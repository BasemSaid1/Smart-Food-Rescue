/**
 * تقييم محرك المطابقة (rules + eligibility) ضد baseline بيعتمد على المسافة بس.
 *
 * التشغيل:  npm run eval
 *
 * بيطبع:
 *  - جدول لكل حالة: الترشيح الأول للمحرك، أول 3 للمحرك، أول 3 للـ baseline،
 *    وهل الاختيار الصح (label) ظهر فيهم
 *  - top-1 و top-3 hit rate للمحرك وللـ baseline
 *  - الأربع حالات السيناريو المطلوبة في العرض
 *  - زمن المطابقة ومقارنته بهدف نشر التبرع في أقل من دقيقتين
 */
import { rankCharities } from "../Utils/ai/rules";
import { distanceInKm } from "../Utils/geo/distance";
import {
  FoodCategoryEnum,
  StorageTypeEnum,
} from "../Utils/enums/donation.enum";

interface IEvalCharity {
  id: string;
  name: string;
  lat: number;
  lng: number;
  capacityKg: number;
  acceptedCategories: FoodCategoryEnum[];
}

interface IEvalCase {
  id: string;
  title: string;
  category: FoodCategoryEnum;
  quantityKg: number;
  lat: number;
  lng: number;
  preparedHoursAgo: number;
  storageType: StorageTypeEnum;
  hoursToExpiry: number;
  /** الجمعية اللي إنسان هيختارها: بتقبل النوع، سعتها تكفي، وقريبة */
  label: string;
  note?: string;
}

const CHARITIES: IEvalCharity[] = [
  {
    id: "c1",
    name: "Resala Food Bank",
    lat: 30.0459,
    lng: 31.2406,
    capacityKg: 120,
    acceptedCategories: [
      FoodCategoryEnum.Cooked,
      FoodCategoryEnum.Bakery,
      FoodCategoryEnum.Produce,
      FoodCategoryEnum.Canned,
    ],
  },
  {
    id: "c2",
    name: "Egyptian Food Bank",
    lat: 30.0561,
    lng: 31.2001,
    capacityKg: 80,
    acceptedCategories: [
      FoodCategoryEnum.Bakery,
      FoodCategoryEnum.Produce,
      FoodCategoryEnum.Dairy,
      FoodCategoryEnum.Canned,
    ],
  },
  {
    id: "c3",
    name: "Al Orman Charity",
    lat: 29.9902,
    lng: 31.1667,
    capacityKg: 60,
    acceptedCategories: [FoodCategoryEnum.Cooked, FoodCategoryEnum.Bakery],
  },
  {
    id: "c4",
    name: "Misr El Kheir",
    lat: 30.0131,
    lng: 31.2089,
    capacityKg: 200,
    acceptedCategories: [
      FoodCategoryEnum.Cooked,
      FoodCategoryEnum.Bakery,
      FoodCategoryEnum.Produce,
      FoodCategoryEnum.Dairy,
      FoodCategoryEnum.Canned,
    ],
  },
  {
    id: "c5",
    name: "Dar Al Orman",
    lat: 30.0912,
    lng: 31.301,
    capacityKg: 40,
    acceptedCategories: [FoodCategoryEnum.Bakery, FoodCategoryEnum.Produce],
  },
  {
    id: "c6",
    name: "Life Makers",
    lat: 30.1219,
    lng: 31.3487,
    capacityKg: 25,
    acceptedCategories: [FoodCategoryEnum.Produce, FoodCategoryEnum.Canned],
  },
  {
    id: "c7",
    name: "Second Chance Kitchen",
    lat: 30.02,
    lng: 31.25,
    capacityKg: 15,
    acceptedCategories: [FoodCategoryEnum.Cooked],
  },
  {
    id: "c8",
    name: "Food for All",
    lat: 30.07,
    lng: 31.15,
    capacityKg: 90,
    acceptedCategories: [
      FoodCategoryEnum.Dairy,
      FoodCategoryEnum.Canned,
      FoodCategoryEnum.Cooked,
    ],
  },
  {
    id: "c9",
    name: "Children's Village",
    lat: 30.105,
    lng: 31.24,
    capacityKg: 35,
    acceptedCategories: [
      FoodCategoryEnum.Dairy,
      FoodCategoryEnum.Bakery,
      FoodCategoryEnum.Produce,
    ],
  },
  {
    id: "c10",
    name: "Zamalek Pantry",
    lat: 30.06,
    lng: 31.22,
    capacityKg: 10,
    acceptedCategories: [FoodCategoryEnum.Cooked, FoodCategoryEnum.Bakery],
  },
];

// 30 تبرع معمولين بعلامة (label) لكل واحد.
// الملاحظة بتشرح ليه الجمعية دي هي الاختيار المنطقي.
const CASES: IEvalCase[] = [
  { id: "d01", title: "Cooked rice", category: FoodCategoryEnum.Cooked, quantityKg: 10, lat: 30.0626, lng: 31.3417, preparedHoursAgo: 2, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 6, label: "c1", note: "Nasr City: أقرب جمعية بتقبل مطبوخ وسعتها كافية" },
  { id: "d02", title: "Bread trays", category: FoodCategoryEnum.Bakery, quantityKg: 20, lat: 30.0626, lng: 31.3417, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c5", note: "خبز في نافذة 4 ساعات، Dar Al Orman أقرب واحدة بتقبل مخبوزات" },
  { id: "d03", title: "Vegetable crates", category: FoodCategoryEnum.Produce, quantityKg: 18, lat: 30.087, lng: 31.334, preparedHoursAgo: 3, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 12, label: "c5", note: "Heliopolis: Dar Al Orman على 3 كم وسعتها 40" },
  { id: "d04", title: "Canned boxes", category: FoodCategoryEnum.Canned, quantityKg: 15, lat: 30.087, lng: 31.334, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c6", note: "Life Makers بتقبل معلبات وسعتها 25، Dar Al Orman مابتقبلش" },
  { id: "d05", title: "Chicken stew", category: FoodCategoryEnum.Cooked, quantityKg: 12, lat: 30.0561, lng: 31.2001, preparedHoursAgo: 2, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 8, label: "c8", note: "Mohandessin: Egyptian FB مابتقبلش مطبوخ، Food for All على 5 كم" },
  { id: "d06", title: "Dairy pallet", category: FoodCategoryEnum.Dairy, quantityKg: 30, lat: 30.0561, lng: 31.2001, preparedHoursAgo: 4, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 10, label: "c2", note: "على نفس النقطة، Egyptian FB سعتها 80" },
  { id: "d07", title: "Bakery surplus", category: FoodCategoryEnum.Bakery, quantityKg: 40, lat: 30.06, lng: 31.22, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c2", note: "Zamalek Pantry سعتها 10 بس، فالأقرب الكافية هي c2" },
  { id: "d08", title: "Iftar trays", category: FoodCategoryEnum.Cooked, quantityKg: 8, lat: 29.9602, lng: 31.2569, preparedHoursAgo: 1, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 6, label: "c7", note: "Maadi: Second Chance Kitchen على 7 كم وسعتها 15" },
  { id: "d09", title: "Pastry boxes", category: FoodCategoryEnum.Bakery, quantityKg: 25, lat: 29.9602, lng: 31.2569, preparedHoursAgo: 2, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 2, label: "c4", note: "c7 مابتقبلش مخبوزات، Misr El Kheir أقرب واحدة بتقبل" },
  { id: "d10", title: "Cooked pasta", category: FoodCategoryEnum.Cooked, quantityKg: 15, lat: 29.9902, lng: 31.1667, preparedHoursAgo: 2, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 9, label: "c3", note: "Haram: Al Orman على نفس النقطة" },
  { id: "d11", title: "Bread bags", category: FoodCategoryEnum.Bakery, quantityKg: 10, lat: 29.9902, lng: 31.1667, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c3", note: "نفس النقطة، سعتها 60" },
  { id: "d12", title: "Yoghurt cups", category: FoodCategoryEnum.Dairy, quantityKg: 12, lat: 30.109, lng: 31.244, preparedHoursAgo: 3, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 14, label: "c9", note: "Shubra: Children's Village على أقل من كيلو" },
  { id: "d13", title: "Fruit boxes", category: FoodCategoryEnum.Produce, quantityKg: 20, lat: 30.109, lng: 31.244, preparedHoursAgo: 4, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 15, label: "c9", note: "نفس النقطة، بتقبل فاكهة وخضار" },
  { id: "d14", title: "Cooked lentils", category: FoodCategoryEnum.Cooked, quantityKg: 9, lat: 30.109, lng: 31.244, preparedHoursAgo: 2, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 7, label: "c10", note: "Zamalek Pantry على 6 كم وسعتها 10 تكفي 9 كجم" },
  { id: "d15", title: "Bakery mix", category: FoodCategoryEnum.Bakery, quantityKg: 35, lat: 30.109, lng: 31.244, preparedHoursAgo: 2, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 2, label: "c1", note: "c10 سعتها 10 بس، فالأقرب الكافية Resala" },
  { id: "d16", title: "Canned tuna", category: FoodCategoryEnum.Canned, quantityKg: 45, lat: 30.07, lng: 31.15, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c8", note: "على نفس النقطة، سعتها 90" },
  { id: "d17", title: "Dairy crates", category: FoodCategoryEnum.Dairy, quantityKg: 60, lat: 30.07, lng: 31.15, preparedHoursAgo: 6, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 16, label: "c8", note: "c8 سعتها 90 وأقرب واحدة" },
  { id: "d18", title: "Produce sacks", category: FoodCategoryEnum.Produce, quantityKg: 30, lat: 30.0912, lng: 31.301, preparedHoursAgo: 5, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 18, label: "c5", note: "Dar Al Orman على نفس النقطة" },
  { id: "d19", title: "Cooked chicken", category: FoodCategoryEnum.Cooked, quantityKg: 14, lat: 30.0912, lng: 31.301, preparedHoursAgo: 2, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 8, label: "c1", note: "c5 مابتقبلش مطبوخ، Resala أقرب واحدة بتقبل" },
  { id: "d20", title: "Bread crates", category: FoodCategoryEnum.Bakery, quantityKg: 22, lat: 30.0459, lng: 31.2406, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c1", note: "Downtown: Resala على نفس النقطة" },
  { id: "d21", title: "Rice pots", category: FoodCategoryEnum.Cooked, quantityKg: 25, lat: 30.0459, lng: 31.2406, preparedHoursAgo: 3, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 9, label: "c1", note: "نفس النقطة، سعتها 120" },
  { id: "d22", title: "Milk cartons", category: FoodCategoryEnum.Dairy, quantityKg: 18, lat: 30.0459, lng: 31.2406, preparedHoursAgo: 4, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 12, label: "c4", note: "Resala مابتقبلش ألبان، Misr El Kheir أقرب واحدة بتقبل" },
  { id: "d23", title: "Vegetable trays", category: FoodCategoryEnum.Produce, quantityKg: 16, lat: 30.1219, lng: 31.3487, preparedHoursAgo: 3, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 13, label: "c6", note: "Life Makers على نفس النقطة" },
  { id: "d24", title: "Canned beans", category: FoodCategoryEnum.Canned, quantityKg: 20, lat: 30.1219, lng: 31.3487, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c6", note: "نفس النقطة، سعتها 25" },
  { id: "d25", title: "Cooked koshary", category: FoodCategoryEnum.Cooked, quantityKg: 11, lat: 30.0131, lng: 31.2089, preparedHoursAgo: 2, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 7, label: "c4", note: "Giza: Misr El Kheir على نفس النقطة" },
  { id: "d26", title: "Bakery boxes", category: FoodCategoryEnum.Bakery, quantityKg: 28, lat: 30.0131, lng: 31.2089, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c4", note: "نفس النقطة، سعتها 200" },
  { id: "d27", title: "Dairy boxes", category: FoodCategoryEnum.Dairy, quantityKg: 14, lat: 30.0384, lng: 31.2122, preparedHoursAgo: 3, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 15, label: "c2", note: "Dokki: Egyptian FB على 2.5 كم وسعتها 80" },
  { id: "d28", title: "Produce boxes", category: FoodCategoryEnum.Produce, quantityKg: 24, lat: 30.0384, lng: 31.2122, preparedHoursAgo: 4, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 16, label: "c2", note: "نفس النقطة تقريبًا، بتقبل خضار" },
  { id: "d29", title: "Canned goods", category: FoodCategoryEnum.Canned, quantityKg: 33, lat: 30.0131, lng: 31.2089, preparedHoursAgo: 1, storageType: StorageTypeEnum.Ambient, hoursToExpiry: 3, label: "c4", note: "Misr El Kheir بتقبل معلبات وسعتها 200" },
  { id: "d30", title: "Cooked fish", category: FoodCategoryEnum.Cooked, quantityKg: 13, lat: 30.02, lng: 31.25, preparedHoursAgo: 1, storageType: StorageTypeEnum.Chilled, hoursToExpiry: 5, label: "c7", note: "Second Chance Kitchen على نفس النقطة" },
];

const NOW = new Date();

const toDonation = (item: IEvalCase) => ({
  category: item.category,
  quantityKg: item.quantityKg,
  preparedAt: new Date(NOW.getTime() - item.preparedHoursAgo * 3_600_000),
  storageType: item.storageType,
  availableFrom: new Date(NOW.getTime() - item.preparedHoursAgo * 3_600_000),
  expiresAt: new Date(NOW.getTime() + item.hoursToExpiry * 3_600_000),
  location: { lat: item.lat, lng: item.lng },
});

const toCharity = (item: IEvalCharity) => ({
  _id: { toString: () => item.id },
  firstName: item.name,
  lastName: "",
  organizationName: item.name,
  location: { lat: item.lat, lng: item.lng },
  capacityKg: item.capacityKg,
  acceptedCategories: item.acceptedCategories,
});

// baseline: أقرب 3 جمعيات بالمسافة بس، من غير أهلية ولا سعة
const distanceBaseline = (item: IEvalCase): string[] =>
  CHARITIES.map((charity) => ({
    id: charity.id,
    distanceKm: distanceInKm({
      from: { lat: item.lat, lng: item.lng },
      to: { lat: charity.lat, lng: charity.lng },
    }),
  }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 3)
    .map((entry) => entry.id);

const evaluate = (): void => {
  let engineTop1 = 0;
  let engineTop3 = 0;
  let baseTop1 = 0;
  let baseTop3 = 0;
  let labelRejected = 0;

  console.log("");
  console.log("=== محرك المطابقة ضد baseline بالمسافة ===");
  console.log(
    "id    label  engine#1  engine top3        baseline top3      engine  base",
  );

  for (const item of CASES) {
    const result = rankCharities({
      donation: toDonation(item),
      charities: CHARITIES.map(toCharity),
      now: NOW,
    });

    const engineIds = result.ranked.map((row) => row.id);
    const engineTopThree = engineIds.slice(0, 3);
    const baseIds = distanceBaseline(item);

    const hit1 = engineIds[0] === item.label;
    const hit3 = engineTopThree.includes(item.label);
    const baseHit1 = baseIds[0] === item.label;
    const baseHit3 = baseIds.includes(item.label);

    if (hit1) engineTop1 += 1;
    if (hit3) engineTop3 += 1;
    if (baseHit1) baseTop1 += 1;
    if (baseHit3) baseTop3 += 1;
    if (result.rejected.some((row) => row.id === item.label)) labelRejected += 1;

    console.log(
      [
        item.id.padEnd(5),
        item.label.padEnd(6),
        (engineIds[0] ?? "-").padEnd(9),
        engineTopThree.join(",").padEnd(18),
        baseIds.join(",").padEnd(18),
        (hit1 ? "hit" : hit3 ? "top3" : "miss").padEnd(7),
        baseHit1 ? "hit" : baseHit3 ? "top3" : "miss",
      ].join(" "),
    );
  }

  const total = CASES.length;
  const pct = (value: number): string =>
    `${Math.round((value / total) * 1000) / 10}%`;

  console.log("");
  console.log(`حالات: ${total}`);
  console.log(`top-1 hit rate  : المحرك ${pct(engineTop1)} (${engineTop1}/${total})   baseline ${pct(baseTop1)} (${baseTop1}/${total})`);
  console.log(`top-3 hit rate  : المحرك ${pct(engineTop3)} (${engineTop3}/${total})   baseline ${pct(baseTop3)} (${baseTop3}/${total})`);
  console.log(`الاختيار الصح اتشال بالفلتر (لازم يكون 0): ${labelRejected}`);

  // الأربع حالات المطلوبة في العرض
  const scenario = (
    name: string,
    item: IEvalCase,
    check: (info: {
      top1: string | undefined;
      rankedIds: string[];
      rejectedIds: string[];
    }) => boolean,
  ): boolean => {
    const result = rankCharities({
      donation: toDonation(item),
      charities: CHARITIES.map(toCharity),
      now: NOW,
    });

    const info = {
      top1: result.ranked[0]?.id,
      rankedIds: result.ranked.map((row) => row.id),
      rejectedIds: result.rejected.map((row) => row.id),
    };

    const ok = check(info);
    console.log(
      `  ${ok ? "PASS" : "FAIL"} ${name} -> top1=${info.top1 ?? "-"} rejected=[${info.rejectedIds.join(",")}]`,
    );
    return ok;
  };

  console.log("");
  console.log("=== حالات السيناريو ===");

  const scenarioResults = [
    scenario(
      "جمعية قريبة مابتاخدش النوع، وجمعية بعيدة بتاخده",
      {
        id: "s1",
        title: "Cooked rice",
        category: FoodCategoryEnum.Cooked,
        quantityKg: 10,
        lat: 30.0912,
        lng: 31.301,
        preparedHoursAgo: 2,
        storageType: StorageTypeEnum.Chilled,
        hoursToExpiry: 6,
        label: "c1",
      },
      ({ top1, rejectedIds }) =>
        top1 === "c1" && rejectedIds.includes("c5"),
    ),
    scenario(
      "الجمعية اللي بتاخد النوع بتفوز على الأقرب اللي مابياخدوش",
      {
        id: "s2",
        title: "Canned goods",
        category: FoodCategoryEnum.Canned,
        quantityKg: 15,
        lat: 29.9902,
        lng: 31.1667,
        preparedHoursAgo: 1,
        storageType: StorageTypeEnum.Ambient,
        hoursToExpiry: 3,
        label: "c4",
      },
      ({ top1, rejectedIds }) =>
        top1 === "c4" && rejectedIds.includes("c3"),
    ),
    scenario(
      "تبرع كبير ضد سعة صغيرة: السعة الكافية بتغلب القرب",
      {
        id: "s3",
        title: "Big bread load",
        category: FoodCategoryEnum.Bakery,
        quantityKg: 60,
        lat: 30.06,
        lng: 31.22,
        preparedHoursAgo: 1,
        storageType: StorageTypeEnum.Ambient,
        hoursToExpiry: 3,
        label: "c2",
      },
      ({ top1, rankedIds }) => top1 === "c2" && rankedIds.indexOf("c10") > 0,
    ),
    scenario(
      "نافذة الاستلام بتنتهي قبل ما حد يوصل: التبرع بيتشال",
      {
        id: "s4",
        title: "Cooked rice left out",
        category: FoodCategoryEnum.Cooked,
        quantityKg: 10,
        lat: 30.0626,
        lng: 31.3417,
        preparedHoursAgo: 8,
        storageType: StorageTypeEnum.Ambient,
        hoursToExpiry: 1,
        label: "c1",
      },
      ({ rankedIds, rejectedIds }) =>
        rankedIds.length === 0 && rejectedIds.length === CHARITIES.length,
    ),
  ];

  // فحص الزمن: هدف نشر التبرع أقل من دقيقتين
  const runs = 20;
  const startedAt = process.hrtime.bigint();
  for (let run = 0; run < runs; run += 1) {
    for (const item of CASES) {
      rankCharities({
        donation: toDonation(item),
        charities: CHARITIES.map(toCharity),
        now: NOW,
      });
    }
  }
  const elapsedMs =
    Number(process.hrtime.bigint() - startedAt) / 1_000_000 / runs;

  const budgetMs = 120_000;
  const geminiWorstCaseMs = 15_000 * 2;
  const estimatedPostMs = elapsedMs + geminiWorstCaseMs;

  console.log("");
  console.log("=== الزمن ===");
  console.log(
    `مطابقة ${CASES.length} تبرع على ${CHARITIES.length} جمعية: ${elapsedMs.toFixed(2)} ms لكل نشر`,
  );
  console.log(
    `أسوأ حالة لنداء Gemini (مهلة 15 ثانية × محاولتين): ${geminiWorstCaseMs / 1000} ثانية`,
  );
  console.log(
    `التقدير الكلي لنشر تبرع: ${(estimatedPostMs / 1000).toFixed(1)} ثانية من أصل ${budgetMs / 1000} ثانية (${estimatedPostMs < budgetMs ? "داخل الهدف" : "خارج الهدف"})`,
  );

  const allScenariosPassed = scenarioResults.every(Boolean);
  const goodHitRate = engineTop3 / total >= baseTop3 / total;
  const withinBudget = estimatedPostMs < budgetMs;

  console.log("");
  if (allScenariosPassed && goodHitRate && withinBudget && labelRejected === 0) {
    console.log("النتيجة: كل الفحوصات نجحت");
    return;
  }

  console.log("النتيجة: في فحص فشل، شوف السطور اللي فوق");
  process.exitCode = 1;
};

evaluate();
