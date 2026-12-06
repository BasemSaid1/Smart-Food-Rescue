import mongoose from "mongoose";
import connectDB from "./DB/connection";
import { UserModel } from "./DB/Models/user.model";
import { RoleEnum } from "./Utils/enums/user.enum";

const run = async (): Promise<void> => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const firstName = process.env.ADMIN_FIRST_NAME?.trim() || "Admin";
  const lastName = process.env.ADMIN_LAST_NAME?.trim() || "User";

  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL is invalid");
  }

  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.CONFIRM_ADMIN_CREATION !== "true"
  ) {
    throw new Error(
      "Set CONFIRM_ADMIN_CREATION=true to create an admin in production",
    );
  }

  await connectDB();

  const existing = await UserModel.findOne({ email }).select("+password role");

  if (existing) {
    if (existing.role !== RoleEnum.Admin) {
      throw new Error("This email already belongs to a non-admin account");
    }

    console.log("Admin account already exists. Nothing created.");
    return;
  }

  await UserModel.create({
    firstName,
    lastName,
    email,
    role: RoleEnum.Admin,
    password,
    confirmedAt: new Date(),
  });

  console.log("Admin account created successfully.");
};

run()
  .catch((error: unknown) => {
    console.error(
      "Create admin failed:",
      error instanceof Error ? error.message : error,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
