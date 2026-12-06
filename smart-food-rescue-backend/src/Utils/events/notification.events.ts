import { EventEmitter } from "node:events";
import { Types } from "mongoose";
import { sendNotification } from "../notifications/send.notification";
import { NotificationTypeEnum } from "../../DB/Models/notification.model";

export const notificationEvents = new EventEmitter();

interface IActor {
  _id: Types.ObjectId;
  firstName: string;
  lastName: string;
}

const fullName = (user: IActor): string => {
  return `${user.firstName} ${user.lastName}`.trim();
};

notificationEvents.on(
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

notificationEvents.on(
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

notificationEvents.on(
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

notificationEvents.on(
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

notificationEvents.on(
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

notificationEvents.on(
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
