import mongoose from "mongoose";
import connectDB from "./DB/connection";
import { UserModel } from "./DB/Models/user.model";
import { DonationModel } from "./DB/Models/donation.model";
import { RoleEnum, VerificationStatusEnum } from "./Utils/enums/user.enum";
import {
  CategorySourceEnum,
  DonationStatusEnum,
  FoodCategoryEnum,
  StorageTypeEnum,
} from "./Utils/enums/donation.enum";

const PASSWORD = process.env.SEED_PASSWORD || "Passw0rd!23";

const hoursFromNow = (hours: number): Date =>
  new Date(Date.now() + hours * 60 * 60 * 1000);

const hoursAgo = (hours: number): Date =>
  new Date(Date.now() - hours * 60 * 60 * 1000);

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
    acceptedCategories: [
      FoodCategoryEnum.Cooked,
      FoodCategoryEnum.Bakery,
      FoodCategoryEnum.Produce,
      FoodCategoryEnum.Canned,
    ],
    verificationStatus: VerificationStatusEnum.Approved,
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
    acceptedCategories: [
      FoodCategoryEnum.Bakery,
      FoodCategoryEnum.Produce,
      FoodCategoryEnum.Dairy,
      FoodCategoryEnum.Canned,
    ],
    verificationStatus: VerificationStatusEnum.Approved,
  },
  // جمعية لسه مستنية توثيق الأدمن (للديمو)
  {
    firstName: "Nour",
    lastName: "Ibrahim",
    email: "charity3@sfr.local",
    role: RoleEnum.Charity,
    organizationName: "Al Orman Charity",
    address: "Haram, Giza",
    phone: "+201000000005",
    location: { lat: 29.9902, lng: 31.1667 },
    capacityKg: 60,
    acceptedCategories: [FoodCategoryEnum.Cooked, FoodCategoryEnum.Bakery],
    verificationStatus: VerificationStatusEnum.Pending,
  },
];

const seedDonations = [
  {
    title: "Fresh bakery bread",
    description: "Assorted bread from today's batch, packed in paper bags",
    category: FoodCategoryEnum.Bakery,
    tags: ["bread", "bakery"],
    quantityKg: 12,
    pickupAddress: "Nasr City, Cairo",
    location: { lat: 30.0626, lng: 31.3417 },
    preparedAt: hoursAgo(2),
    storageType: StorageTypeEnum.Ambient,
    availableFrom: new Date(),
    expiresAt: hoursFromNow(2),
    status: DonationStatusEnum.Available,
  },
  {
    title: "Cooked rice and chicken",
    description: "Buffet leftovers, kept refrigerated since the event",
    category: FoodCategoryEnum.Cooked,
    tags: ["rice", "chicken"],
    quantityKg: 18,
    pickupAddress: "Dokki, Giza",
    location: { lat: 30.0384, lng: 31.2122 },
    preparedAt: hoursAgo(4),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(),
    expiresAt: hoursFromNow(5),
    status: DonationStatusEnum.Available,
  },
  {
    title: "Fresh vegetables boxes",
    description: "Tomatoes, cucumbers, peppers from the market",
    category: FoodCategoryEnum.Produce,
    tags: ["tomatoes", "cucumbers", "peppers"],
    quantityKg: 25,
    pickupAddress: "Nasr City, Cairo",
    location: { lat: 30.0626, lng: 31.3417 },
    preparedAt: hoursAgo(6),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: new Date(),
    expiresAt: hoursFromNow(18),
    status: DonationStatusEnum.Available,
  },
  {
    title: "Frozen beef portions",
    description: "Frozen beef packs kept in the freezer since yesterday",
    category: FoodCategoryEnum.Cooked,
    tags: ["beef", "frozen"],
    quantityKg: 30,
    pickupAddress: "Mohandessin, Giza",
    location: { lat: 30.0561, lng: 31.2001 },
    preparedAt: hoursAgo(20),
    storageType: StorageTypeEnum.Frozen,
    availableFrom: new Date(),
    expiresAt: hoursFromNow(40),
    status: DonationStatusEnum.Available,
  },
  // القصد منها إنها تتشال بفلتر الأهلية: نافذة التخزين أطول من تقدير التخزين الجاف
  {
    title: "Canned goods bundle",
    description: "Beans, tuna and tomato paste cans, dry storage",
    category: FoodCategoryEnum.Canned,
    tags: ["beans", "tuna", "canned"],
    quantityKg: 40,
    pickupAddress: "Downtown, Cairo",
    location: { lat: 30.0459, lng: 31.2406 },
    preparedAt: hoursAgo(10),
    storageType: StorageTypeEnum.Ambient,
    availableFrom: new Date(),
    expiresAt: hoursFromNow(72),
    status: DonationStatusEnum.Available,
  },
  // القصد منها اختبار شرط availableFrom: متاحة للاستلام بعد 4 ساعات
  {
    title: "Dairy boxes",
    description: "Yoghurt and white cheese boxes, kept chilled",
    category: FoodCategoryEnum.Dairy,
    tags: ["yoghurt", "cheese"],
    quantityKg: 15,
    pickupAddress: "Mohandessin, Giza",
    location: { lat: 30.0561, lng: 31.2001 },
    preparedAt: hoursAgo(2),
    storageType: StorageTypeEnum.Chilled,
    availableFrom: hoursFromNow(4),
    expiresAt: hoursFromNow(10),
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

  // تحديث الجمعيات القديمة اللي اتزرعت قبل إضافة التوثيق
  await UserModel.updateMany(
    {
      role: RoleEnum.Charity,
      verificationStatus: { $exists: false },
    },
    {
      $set: {
        verificationStatus: VerificationStatusEnum.Approved,
        acceptedCategories: Object.values(FoodCategoryEnum),
      },
    },
  );

  // نتأكد إن فهرس البحث الجغرافي موجود
  await DonationModel.init();

  // تبرعات قديمة من غير geo: بنبني النقطة من location
  const missingGeo = await DonationModel.find({
    geo: { $exists: false },
  }).select("_id location");

  for (const row of missingGeo) {
    if (!row.location) continue;
    await DonationModel.updateOne(
      { _id: row._id },
      {
        $set: {
          geo: {
            type: "Point",
            coordinates: [row.location.lng, row.location.lat],
          },
        },
      },
    );
  }

  // تبرعات قديمة من غير preparedAt / storageType: بنكملها بقيم افتراضية
  await DonationModel.updateMany(
    { preparedAt: { $exists: false } },
    { $set: { storageType: StorageTypeEnum.Ambient } },
  );

  const legacyDonations = await DonationModel.find({
    preparedAt: { $exists: false },
  }).select("_id createdAt");

  for (const legacy of legacyDonations) {
    await DonationModel.updateOne(
      { _id: legacy._id },
      { $set: { preparedAt: legacy.createdAt ?? new Date() } },
    );
  }

  const donor = await UserModel.findOne({ email: "donor1@sfr.local" });

  if (donor && (await DonationModel.countDocuments({})) === 0) {
    for (const donation of seedDonations) {
      await DonationModel.create({
        ...donation,
        categorySource: CategorySourceEnum.Donor,
        createdBy: donor._id,
      });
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
