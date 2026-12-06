import mongoose from "mongoose";
import connectDB from "./DB/connection";
import { UserModel } from "./DB/Models/user.model";
import { DonationModel } from "./DB/Models/donation.model";
import { RoleEnum } from "./Utils/enums/user.enum";
import {
  DonationStatusEnum,
  FoodCategoryEnum,
} from "./Utils/enums/donation.enum";

const PASSWORD = process.env.SEED_PASSWORD || "Passw0rd!23";

const hoursFromNow = (hours: number): Date =>
  new Date(Date.now() + hours * 60 * 60 * 1000);

const seedUsers = [
  {
    firstName: "Basem",
    lastName: "Said",
    email: "admin@sfr.local",
    role: RoleEnum.Admin,
  },
  {
    firstName: "Ahmed",
    lastName: "Hassan",
    email: "donor1@sfr.local",
    role: RoleEnum.Donor,
    phone: "+201000000001",
    address: "Nasr City, Cairo",
    location: { lat: 30.0626, lng: 31.3417 },
  },
  {
    firstName: "Mona",
    lastName: "Adel",
    email: "donor2@sfr.local",
    role: RoleEnum.Donor,
    phone: "+201000000002",
    address: "Dokki, Giza",
    location: { lat: 30.0384, lng: 31.2122 },
  },
  {
    firstName: "Sara",
    lastName: "Khaled",
    email: "charity1@sfr.local",
    role: RoleEnum.Charity,
    organizationName: "Resala Food Bank",
    address: "Downtown, Cairo",
    phone: "+201000000003",
    location: { lat: 30.0459, lng: 31.2406 },
    capacityKg: 120,
  },
  {
    firstName: "Omar",
    lastName: "Fathy",
    email: "charity2@sfr.local",
    role: RoleEnum.Charity,
    organizationName: "Egyptian Food Bank",
    address: "Mohandessin, Giza",
    phone: "+201000000004",
    location: { lat: 30.0561, lng: 31.2001 },
    capacityKg: 80,
  },
];

const seedDonations = [
  {
    title: "Fresh bakery bread",
    description: "Assorted bread from today's batch",
    category: FoodCategoryEnum.Bakery,
    quantityKg: 12,
    pickupAddress: "Nasr City, Cairo",
    location: { lat: 30.0626, lng: 31.3417 },
    availableFrom: new Date(),
    expiresAt: hoursFromNow(8),
    status: DonationStatusEnum.Available,
  },
  {
    title: "Cooked rice and chicken",
    description: "Buffet leftovers, kept refrigerated",
    category: FoodCategoryEnum.Cooked,
    quantityKg: 18,
    pickupAddress: "Dokki, Giza",
    location: { lat: 30.0384, lng: 31.2122 },
    availableFrom: new Date(),
    expiresAt: hoursFromNow(5),
    status: DonationStatusEnum.Available,
  },
  {
    title: "Fresh vegetables boxes",
    description: "Tomatoes, cucumbers, peppers",
    category: FoodCategoryEnum.Produce,
    quantityKg: 25,
    pickupAddress: "Nasr City, Cairo",
    location: { lat: 30.0626, lng: 31.3417 },
    availableFrom: new Date(),
    expiresAt: hoursFromNow(30),
    status: DonationStatusEnum.Available,
  },
];

const run = async (): Promise<void> => {
  await connectDB();

  const created: string[] = [];

  for (const item of seedUsers) {
    const exists = await UserModel.findOne({ email: item.email });
    if (exists) continue;

    await UserModel.create({
      ...item,
      password: PASSWORD,
      confirmedAt: new Date(),
    });

    created.push(item.email);
  }

  const donor = await UserModel.findOne({ email: "donor1@sfr.local" });

  if (donor && (await DonationModel.countDocuments({})) === 0) {
    for (const donation of seedDonations) {
      await DonationModel.create({ ...donation, createdBy: donor._id });
    }
    console.log("sample donations created");
  }

  console.log("seed done");
  if (created.length > 0) {
    console.log(`accounts created (password: ${PASSWORD})`);
    for (const email of created) console.log(` - ${email}`);
  } else {
    console.log("accounts already exist, nothing created");
  }

  await mongoose.disconnect();
};

run().catch(async (error: unknown) => {
  console.error("seed failed", error);
  await mongoose.disconnect();
  process.exit(1);
});
