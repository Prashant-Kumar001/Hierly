import mongoose from "mongoose";
import Application from "../models/Application.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { emails } from "../utils/email.js";
import { canManageJob } from "../services/access.js";
import { notify } from "../services/notify.js";
import { wants } from "../services/prefs.js";
import { emitToUser } from "../sockets/index.js";

const OID = (id) => new mongoose.Types.ObjectId(id);

// Resolve the thread and who the current user is in it
const threadContext = async (appId, user) => {
  const app = await Application.findById(appId)
    .populate({
      path: "job",
      select: "title company postedBy",
      populate: { path: "company", select: "name logoUrl" },
    })
    .populate("applicant", "fullName email profile.avatarUrl preferences");
  if (!app) throw ApiError.notFound("Conversation not found");
  const isApplicant = String(app.applicant._id) === String(user._id);
  const isRecruiter = !isApplicant && canManageJob(user, app.job);
  if (!isApplicant && !isRecruiter)
    throw ApiError.forbidden("You are not part of this conversation");
  return { app, isApplicant, isRecruiter };
};

export const listThreads = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const rows = await Message.aggregate([
    { $match: { $or: [{ sender: me }, { recipient: me }] } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: "$application",
        last: { $first: "$$ROOT" },
        unread: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$recipient", me] },
                  { $eq: [{ $type: "$readAt" }, "missing"] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    { $sort: { "last.createdAt": -1 } },
    { $limit: 100 },
  ]);
  const apps = await Application.find({ _id: { $in: rows.map((r) => r._id) } })
    .select("job applicant status")
    .populate({
      path: "job",
      select: "title company",
      populate: { path: "company", select: "name logoUrl" },
    })
    .populate("applicant", "fullName profile.avatarUrl");
  const byId = new Map(apps.map((a) => [String(a._id), a]));
  const otherUsers = await User.find({
    _id: {
      $in: rows.map((r) =>
        String(r.last.sender) === String(me) ? r.last.recipient : r.last.sender,
      ),
    },
  }).select("fullName profile.avatarUrl");
  const uMap = new Map(otherUsers.map((u) => [String(u._id), u]));

  const threads = rows
    .filter((r) => byId.has(String(r._id)))
    .map((r) => {
      const a = byId.get(String(r._id));
      const otherId =
        String(r.last.sender) === String(me) ? r.last.recipient : r.last.sender;
      const other = uMap.get(String(otherId));
      return {
        applicationId: r._id,
        jobTitle: a.job?.title,
        companyName: a.job?.company?.name,
        status: a.status,
        unread: r.unread,
        counterpart: {
          _id: other?._id,
          fullName: other?.fullName,
          avatarUrl: other?.profile?.avatarUrl,
        },
        lastMessage: {
          body: r.last.body,
          createdAt: r.last.createdAt,
          mine: String(r.last.sender) === String(me),
        },
      };
    });
  res.json({ success: true, data: { threads } });
});

export const getThread = asyncHandler(async (req, res) => {
  const { app, isApplicant } = await threadContext(req.params.id, req.user);
  const messages = await Message.find({ application: app._id })
    .sort({ createdAt: 1 })
    .limit(500);
  // mark everything addressed to me as read, then tell the people who wrote it so they see "Seen" live
  const unreadFilter = {
    application: app._id,
    recipient: req.user._id,
    readAt: { $exists: false },
  };
  const writers = await Message.distinct("sender", unreadFilter);
  if (writers.length) {
    await Message.updateMany(unreadFilter, { readAt: new Date() });
    writers.forEach((w) =>
      emitToUser(w, "messages-read", { application: String(app._id) }),
    );
  }
  const hasRecruiterMessage = messages.some(
    (m) => String(m.sender) !== String(app.applicant._id),
  );
  res.json({
    success: true,
    data: {
      messages,
      context: {
        applicationId: app._id,
        jobTitle: app.job.title,
        companyName: app.job.company?.name,
        status: app.status,
        applicant: {
          _id: app.applicant._id,
          fullName: app.applicant.fullName,
          avatarUrl: app.applicant.profile?.avatarUrl,
        },
        canSend: !isApplicant || hasRecruiterMessage, // candidates can reply once a recruiter reaches out
      },
    },
  });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const { app, isApplicant } = await threadContext(req.params.id, req.user);
  const last = await Message.find({ application: app._id })
    .sort({ createdAt: -1 })
    .limit(20);

  let recipientId;
  if (isApplicant) {
    const lastRecruiterMsg = last.find(
      (m) => String(m.sender) !== String(app.applicant._id),
    );
    if (!lastRecruiterMsg)
      throw ApiError.forbidden(
        "You can reply once the recruiter has messaged you",
        "RECRUITER_FIRST",
      );
    recipientId = lastRecruiterMsg.sender;
  } else recipientId = app.applicant._id;

  const msg = await Message.create({
    application: app._id,
    sender: req.user._id,
    recipient: recipientId,
    body: req.body.body,
  });
  emitToUser(recipientId, "message", msg.toJSON());
  emitToUser(req.user._id, "message", msg.toJSON()); // keeps the sender's other tabs/devices in sync
  await notify({
    recipient: recipientId,
    sender: req.user._id,
    type: "message",
    message: `${req.user.fullName}: ${req.body.body.slice(0, 80)}`,
    link: `/messages?app=${app._id}`,
  });

  // email only when the thread was quiet, so rapid back-and-forth does not spam inboxes
  const quiet =
    !last[0] || Date.now() - last[0].createdAt.getTime() > 30 * 60 * 1000;
  if (quiet) {
    const recipient = isApplicant
      ? await User.findById(recipientId).select("fullName email preferences")
      : app.applicant;
    if (wants(recipient, "emailMessages"))
      emails.newMessage(recipient.email, recipient.fullName, {
        from: req.user.fullName,
        jobTitle: app.job.title,
        preview: req.body.body.slice(0, 200).replace(/</g, "&lt;"),
      });
  }
  res.status(201).json({ success: true, data: { message: msg } });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await Message.countDocuments({
    recipient: req.user._id,
    readAt: { $exists: false },
  });
  res.json({ success: true, data: { count } });
});
