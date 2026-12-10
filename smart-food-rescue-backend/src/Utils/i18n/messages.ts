export type Lang = "en" | "ar";

export const DEFAULT_LANG: Lang = "en";

// بنقرا لغة الواجهة من الهيدر اللي الفرونت بيبعته
export const parseLang = (value?: string | null): Lang => {
  if (!value) return DEFAULT_LANG;
  return value.trim().toLowerCase().startsWith("ar") ? "ar" : "en";
};

// رسائل الباك إند اللي بتظهر للمستخدم، بالإنجليزي (المفتاح) والعربي
const arabic: Record<string, string> = {
  "Account Created Successfully": "تم إنشاء الحساب بنجاح",
  "All Notifications Cleared": "تم مسح كل الإشعارات",
  "All Notifications Marked As Read": "تم تعليم كل الإشعارات كمقروءة",
  "At most 6 tags": "٦ وسوم كحد أقصى",
  "Charities Retrieved Successfully": "تم جلب الجمعيات",
  "Description must be Required": "الوصف مطلوب",
  "Donation Created Successfully": "تم نشر التبرع بنجاح",
  "Donation Deleted Successfully": "تم حذف التبرع",
  "Donation ID must be Required": "معرّف التبرع مطلوب",
  "Donation Not Found": "التبرع غير موجود",
  "Donation Retrieved Successfully": "تم جلب التبرع",
  "Donation Updated Successfully": "تم تحديث التبرع",
  "Donation is no longer available": "التبرع مابقاش متاح",
  "Donations Retrieved Successfully": "تم جلب التبرعات",
  "Email Verified Successfully": "تم تأكيد البريد الإلكتروني",
  "Email already exists": "البريد الإلكتروني مستخدم بالفعل",
  "First name must be Required": "الاسم الأول مطلوب",
  "First name must be at least 3 characters": "الاسم الأول ٣ حروف على الأقل",
  "First name must be at most 25 characters": "الاسم الأول ٢٥ حرف كحد أقصى",
  "Impact Retrieved Successfully": "تم جلب أرقام الأثر",
  "Invalid Email Address": "بريد إلكتروني غير صحيح",
  "Invalid ID format": "صيغة المعرّف غير صحيحة",
  "Invalid OTP": "الكود غير صحيح",
  "Invalid Role": "الدور غير صحيح",
  "Invalid availableFrom date": "تاريخ الإتاحة غير صحيح",
  "Invalid email or password": "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  "Invalid expiresAt date": "تاريخ الانتهاء غير صحيح",
  "Invalid phone number": "رقم الهاتف غير صحيح",
  "Invalid preparedAt date": "تاريخ التحضير غير صحيح",
  "Invalid reset token": "رابط الاستعادة غير صحيح",
  "Last name must be Required": "اسم العائلة مطلوب",
  "Last name must be at least 3 characters": "اسم العائلة ٣ حروف على الأقل",
  "Last name must be at most 25 characters": "اسم العائلة ٢٥ حرف كحد أقصى",
  "Latitude must be a number": "خط العرض لازم يكون رقم",
  "Logged Out Successfully": "تم تسجيل الخروج",
  "Longitude must be a number": "خط الطول لازم يكون رقم",
  "No account with this email": "مفيش حساب بالبريد الإلكتروني ده",
  "Not authorized": "مش مسموح لك",
  "Not authorized to accept this request": "مش مسموح لك بقبول الطلب ده",
  "Not authorized to access this request": "مش مسموح لك بالوصول للطلب ده",
  "Not authorized to access this resource": "مش مسموح لك بالوصول للمحتوى ده",
  "Not authorized to cancel this request": "مش مسموح لك بإلغاء الطلب ده",
  "Not authorized to reject this request": "مش مسموح لك برفض الطلب ده",
  "Not authorized to update this request": "مش مسموح لك بتعديل الطلب ده",
  "Nothing to update": "مفيش حاجة تتعدل",
  "Notification Deleted Successfully": "تم حذف الإشعار",
  "Notification Marked As Read": "تم تعليم الإشعار كمقروء",
  "Notification Not Found": "الإشعار غير موجود",
  "Notifications Retrieved Successfully": "تم جلب الإشعارات",
  "Only the donor can rate this request": "المتبرع بس هو اللي يقيّم الطلب ده",
  "Organization name is required for charities": "اسم الجمعية مطلوب",
  "Password Reset Successfully, please sign in again": "تم تغيير كلمة المرور، سجّل الدخول تاني",
  "Password must be Required": "كلمة المرور مطلوبة",
  "Password must be at least 8 characters": "كلمة المرور ٨ حروف على الأقل",
  "Password must be at most 64 characters": "كلمة المرور ٦٤ حرف كحد أقصى",
  "Password reset token generated": "تم إنشاء رابط استعادة كلمة المرور",
  "Pickup address must be Required": "عنوان الاستلام مطلوب",
  "Pickup address must be at least 3 characters": "عنوان الاستلام ٣ حروف على الأقل",
  "Pickup code is 4 digits": "كود الاستلام ٤ أرقام",
  "Pickup code is required": "كود الاستلام مطلوب",
  "Profile Retrieved Successfully": "تم جلب الملف الشخصي",
  "Profile Updated Successfully": "تم تحديث الملف الشخصي",
  "Quantity must be a number": "الكمية لازم تكون رقم",
  "Quantity must be at least 0.1 kg": "الكمية ٠.١ كجم على الأقل",
  "Recommendations Retrieved Successfully": "تم جلب الترشيحات",
  "Request Accepted Successfully": "تم قبول الطلب",
  "Request Cancelled Successfully": "تم إلغاء الطلب",
  "Request Created Successfully": "تم إرسال الطلب",
  "Request Delivered Successfully": "تم تأكيد التسليم",
  "Request ID must be Required": "معرّف الطلب مطلوب",
  "Request Marked As Picked Up": "تم تأكيد الاستلام",
  "Request Not Found": "الطلب غير موجود",
  "Request Rejected Successfully": "تم رفض الطلب",
  "Request Retrieved Successfully": "تم جلب الطلب",
  "Request is not pending": "الطلب مش في انتظار الموافقة",
  "Request is not pending anymore": "الطلب مابقاش في انتظار الموافقة",
  "Request must be accepted first": "لازم الطلب يتقبل الأول",
  "Request must be picked up first": "لازم تأكد الاستلام الأول",
  "Requests Retrieved Successfully": "تم جلب الطلبات",
  "Reset token must be Required": "رابط الاستعادة مطلوب",
  "Route Not Found": "الصفحة غير موجودة",
  "Session expired, please sign in again": "انتهت الجلسة، سجّل الدخول تاني",
  "Stars must be a number": "عدد النجوم لازم يكون رقم",
  "Stars must be from 1 to 5": "التقييم من ١ لـ ٥ نجوم",
  "Stats Retrieved Successfully": "تم جلب الأرقام",
  "Thanks for rating": "شكرًا على التقييم",
  "This code is wrong or has expired": "الكود غلط أو انتهت صلاحيته",
  "This donation is not available": "التبرع ده مش متاح",
  "This email is already verified": "البريد الإلكتروني متأكد بالفعل",
  "This request cannot be cancelled": "الطلب ده ماينفعش يتلغي",
  "This request is already rated": "الطلب ده اتقيّم بالفعل",
  "Thanks": "شكرًا",
  "Title must be Required": "العنوان مطلوب",
  "Title must be at least 3 characters": "العنوان ٣ حروف على الأقل",
  "Title must be at most 120 characters": "العنوان ١٢٠ حرف كحد أقصى",
  "Too Many Requests , Please Try Agin Later": "طلبات كتير، جرّب تاني بعد شوية",
  "User Blocked Successfully": "تم حجب المستخدم",
  "User ID must be Required": "معرّف المستخدم مطلوب",
  "User Not Found": "المستخدم غير موجود",
  "User Retrieved Successfully": "تم جلب المستخدم",
  "User Unblocked Successfully": "تم فك الحجب",
  "Users Retrieved Successfully": "تم جلب المستخدمين",
  "Validation Error": "بيانات غير صحيحة",
  "Verification code is 6 digits": "كود التأكيد ٦ أرقام",
  "Verification code is required": "كود التأكيد مطلوب",
  "Welcome": "أهلًا بيك",
  "Write at least 10 characters about the food": "اكتب ١٠ حروف على الأقل عن الطعام",
  "You Cannot Request Your Own Donation": "ماينفعش تطلب تبرعك بنفسك",
  "You already have an open request": "عندك طلب مفتوح بالفعل",
  "availableFrom cannot be before preparedAt": "الإتاحة ماينفعش تكون قبل التحضير",
  "confirmPassword must be Required": "تأكيد كلمة المرور مطلوب",
  "confirmPassword must be at least 8 characters": "تأكيد كلمة المرور ٨ حروف على الأقل",
  "confirmPassword must be at most 64 characters": "تأكيد كلمة المرور ٦٤ حرف كحد أقصى",
  "expiresAt must be after availableFrom": "الانتهاء لازم يكون بعد الإتاحة",
  "invalid authorization format": "صيغة التوكن غير صحيحة",
  "invalid or expired token": "التوكن غير صحيح أو منتهي",
  "lat and lng must be sent together": "خط العرض وخط الطول لازم يتبعتوا مع بعض",
  "missing access token": "التوكن مطلوب",
  "missing authorization header": "هيدر التوكن مطلوب",
  "missing refresh token": "توكن التجديد مطلوب",
  "password missmatch": "كلمتا المرور مش متطابقتين",
  "preparedAt cannot be in the future": "تاريخ التحضير ماينفعش يكون في المستقبل",
  "something went wrong": "حصل خطأ، جرّب تاني",
  "status must be Approved or Rejected": "الحالة لازم تكون موافقة أو رفض",
  "Account is blocked": "الحساب محجوب",
  "Account not found": "الحساب غير موجود",
  "Charity Not Found": "الجمعية غير موجودة",
  "Your charity account is waiting for admin approval":
    "حساب الجمعية في انتظار موافقة الإدارة",
  // رسائل راوند التوصيل والمطابقة
  "Pickup Scheduled Successfully": "تم تحديد موعد الاستلام",
  "Pickup Confirmed Successfully": "تم تأكيد موعد الاستلام",
  "Proof Of Delivery Saved": "تم حفظ إثبات الاستلام",
  "Donation Cancelled Successfully": "تم إلغاء التبرع",
  "Need Profile Retrieved Successfully": "تم جلب بروفايل الاحتياج",
  "Need Profile Saved Successfully": "تم حفظ بروفايل الاحتياج",
  "Audit Log Retrieved Successfully": "تم جلب سجل الإدارة",
  "This request has no pickup code yet, ask the donor to accept it again":
    "الطلب ده لسه مافيهوش كود استلام، اطلب من المتبرع يقبله تاني",
  "Wrong pickup code, ask the donor for the 4-digit code":
    "كود الاستلام غلط، خد الكود الرباعي من المتبرع",
  "This donation is not reserved for your charity anymore":
    "التبرع ده مابقاش محجوز لجمعيتك",
  "You already have an open request for this donation":
    "عندك طلب مفتوح بالفعل على التبرع ده",
  "This request cannot be cancelled anymore": "الطلب ده ماينفعش يتلغي دلوقتي",
  "This donation changed while your request was being sent, please review it and try again":
    "التبرع اتغير وانت بتبعت الطلب، راجعه وجرّب تاني",
  "You can rate the charity after the food is delivered":
    "تقدر تقيّم الجمعية بعد تسليم الطعام",
  "Only available donations can be updated": "التبرعات المتاحة بس هي اللي تتعدل",
  "Cannot delete a donation with an open request":
    "ماينفعش تحذف تبرع عليه طلب مفتوح",
  "This donation has open requests. Reject or cancel them before changing the quantity, category, dates, storage type or location":
    "التبرع ده عليه طلبات مفتوحة. ارفضها أو الغيها قبل ما تعدل الكمية أو النوع أو التواريخ أو التخزين أو المكان",
  "This donation was changed or is no longer available, reload it and try again":
    "التبرع اتغير أو مابقاش متاح، حمّله تاني وجرّب",
  "A request arrived while you were editing, the change was not applied":
    "وصل طلب وانت بتعدل، فالتعديل ماتطبقش",
  "Donation Not Found OR You Are Not Authorized To Update It":
    "التبرع غير موجود أو مش مسموح لك بتعديله",
  "Donation Not Found OR You Are Not Authorized To Delete It":
    "التبرع غير موجود أو مش مسموح لك بحذفه",
  "This donation is not eligible": "التبرع ده مش مناسب لجمعيتك",
  "Pickup time must be in the future": "موعد الاستلام لازم يكون في المستقبل",
  "Pickup time must be before the donation expires":
    "موعد الاستلام لازم يكون قبل انتهاء صلاحية التبرع",
  "Add at least one photo as proof of delivery":
    "ضيف صورة واحدة على الأقل كإثبات استلام",
  "Proof of delivery is only allowed after the request is accepted":
    "إثبات الاستلام بعد قبول الطلب بس",
  "Only the charity that accepted this request can schedule the pickup":
    "الجمعية اللي قبلت الطلب بس هي اللي تحدد موعد الاستلام",
  "Only the donor can confirm the pickup time":
    "المتبرع بس هو اللي يأكد موعد الاستلام",
  "There is no pickup time to confirm yet": "مفيش موعد استلام لسه يتأكد",
  "A cancellation reason is required": "سبب الإلغاء مطلوب",
  "This donation already has an open request, cancel it first":
    "التبرع ده عليه طلب مفتوح، الغيه الأول",
  "Only available donations can be cancelled":
    "التبرعات المتاحة بس هي اللي تتلغي",
  "Reason must be at least 3 characters": "السبب ٣ حروف على الأقل",
  "Scheduled time must be a valid date": "الموعد لازم يكون تاريخ صحيح",
  "windowMinutes must be between 15 and 240": "هامش الموعد من ١٥ لـ ٢٤٠ دقيقة",
  // رسائل راوند الأمان والشات
  "Messages Retrieved Successfully": "تم جلب الرسائل",
  "Message Sent Successfully": "تم إرسال الرسالة",
  "Messages Marked As Read": "تم تعليم الرسائل كمقروءة",
  "Unread Messages Retrieved Successfully": "تم جلب عدد الرسائل غير المقروءة",
  "Message must be Required": "الرسالة مطلوبة",
  "Message must be at most 1000 characters": "الرسالة ١٠٠٠ حرف كحد أقصى",
  "This request is closed, you can't send new messages":
    "الطلب ده مقفول، ماينفعش تبعت رسائل جديدة",
  "You are sending messages too fast": "بتبعت رسايل بسرعة، استنى شوية",
  "Invalid or missing CSRF token, refresh the page and try again":
    "التوكن الأمني ناقص أو غلط، حمّل الصفحة تاني وجرّب",
  "Not Allowed By Cors": "الأصل ده مش مسموح",
  "Invalid date": "تاريخ غير صحيح",
};

// رسائل فيها قيم متغيرة: بنستبدل الجزء الثابت ونسيب القيمة زي ما هي
const rules: Array<{ pattern: RegExp; replace: string }> = [
  {
    pattern: /^This donation is not eligible: (.+)$/,
    replace: "التبرع ده مش مناسب لجمعيتك: $1",
  },
  {
    pattern: /^We sent a 6-digit code to (.+)$/,
    replace: "بعتنالك كود ٦ أرقام على $1",
  },
];

export const translate = (message: string, lang: Lang): string => {
  if (lang === "en" || !message) return message;

  const direct = arabic[message];
  if (direct) return direct;

  for (const rule of rules) {
    if (rule.pattern.test(message)) return message.replace(rule.pattern, rule.replace);
  }

  // مفيش ترجمة: بنرجع النص الإنجليزي بدل ما نرجع فراغ
  return message;
};
