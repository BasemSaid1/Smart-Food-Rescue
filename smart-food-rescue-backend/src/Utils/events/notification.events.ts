import { EventEmitter } from "node:events";
import { Types } from "mongoose";
import { sendNotification } from "../notifications/send.notification";
import { NotificationTypeEnum } from "../../DB/Models/notification.model";

export const notificationEvents = new EventEmitter();

// EventEmitter مابيستناش الـ Promise، فأي فشل في المستمع كان بيبقى
// unhandled rejection ويضيع الإشعار. هنا بنمسك الخطأ ونسجله.
const onEvent = <T>(
  name: string,
  handler: (data: T) => Promise<void>,
): void => {
  notificationEvents.on(name, (data: T) => {
    handler(data).catch((error: unknown) => {
      console.error(`[notification:${name}] failed`, error);
    });
  });
};

interface IActor {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
}

const fullName = (user: IActor): string => {
  return `${user.firstName} ${user.lastName}`.trim();
};

onEvent(
  "requestNew",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_NEW,
      title: "New Food Request",
      body: `${fullName(data.sender)} requested your donation "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "requestAccepted",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_ACCEPTED,
      title: "Request Accepted",
      body: `${fullName(data.sender)} accepted your request for "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "requestRejected",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_REJECTED,
      title: "Request Rejected",
      body: `${fullName(data.sender)} rejected your request for "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "requestPickedUp",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_PICKED_UP,
      title: "Food Picked Up",
      body: `${fullName(data.sender)} picked up "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "requestDelivered",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_DELIVERED,
      title: "Food Delivered",
      body: `${fullName(data.sender)} delivered "${data.title}" to the beneficiaries`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "requestRated",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
    stars: number;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_RATED,
      title: "New Rating",
      body: `${fullName(data.sender)} rated you ${data.stars}/5 for "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "requestCancelled",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.REQUEST_CANCELLED,
      title: "Request Cancelled",
      body: `${fullName(data.sender)} cancelled the request for "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "pickupScheduled",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
    scheduledAt: Date;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.PICKUP_SCHEDULED,
      title: "Pickup time proposed",
      body: `${fullName(data.sender)} proposed ${data.scheduledAt.toISOString()} to collect "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);

onEvent(
  "pickupConfirmed",
  async (data: {
    to: Types.ObjectId;
    sender: IActor;
    donationId: Types.ObjectId;
    requestId: Types.ObjectId;
    title: string;
  }) => {
    await sendNotification({
      userId: data.to,
      senderId: data.sender._id,
      type: NotificationTypeEnum.PICKUP_CONFIRMED,
      title: "Pickup time confirmed",
      body: `${fullName(data.sender)} confirmed the pickup time for "${data.title}"`,
      donationId: data.donationId,
      requestId: data.requestId,
    });
  },
);
