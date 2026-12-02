# KUWI Copy & Funnel Study (`feature/copy-upgrade`)

> **Brand Non-Negotiables:** `#0B0B0F` background · `#7C3AED` primary · `#C8FF2E` accent · `#FFFFFF` text · `Thamanyah Sans` · RTL-first · Apple HIG whitespace & clarity.  
> **Product Scope:** NFC + QR physical/digital cards only (zero discounts, zero crossed-out prices, exact existing prices: `300 ج.م` single/cashier, `890 ج.م` 3-card team, `2,500 ج.م` 10-card branches, `600 ج.م` 2-card VIP).  
> **Compliance Guardrails:** Zero official Google "G" logo, zero 5-star claims/imagery, zero review gating (positive-only filtering), zero Google Maps ranking guarantees, zero "works on any phone" (`أي موبايل` / `كل الموبايلات`) overclaims, zero fabricated testimonials (`[DOSE_APPROVAL_PENDING]`).

---

## 1. Governance: 5 Committees × 11 Experts (55 Experts)

### Expert Roster (Present in Every Committee)
1. **Alex Hormozi** — Offer Value Equation (Dream Outcome × Perceived Likelihood ÷ Time Delay × Effort & Sacrifice), value stacking without discounts.
2. **Eugene Schwartz** — Market Awareness & Sophistication stages (Problem-Aware -> Solution-Aware -> Product-Aware).
3. **David Ogilvy** — Specific, credible claims, headline hooks, research-backed storytelling, avoiding empty hype.
4. **Joanna Wiebe** — Voice-of-Customer (VoC) conversion copywriting, objection pre-emption right above the CTA.
5. **Donald Miller** — StoryBrand SB7 framework (the shop owner is the hero; KUWI is the guide with a 3-step plan).
6. **Seth Godin** — Remarkable word-of-mouth positioning, anti-corporate warmth, permission-based trust.
7. **Claude Hopkins** — Reason-why advertising, tangible mechanism explanation (`NFC + QR` opening the official review form directly).
8. **UX Writer** — High-clarity scannable microcopy, zero jargon, reassuring error/empty states, mobile-first reading.
9. **Egyptian Arabic Copywriter & Local Marketer** — Natural, youthful, warm Cairo/Delta colloquial Egyptian (`عامية مصرية ذكية ولطيفة`) for cafe, restaurant, clinic, and salon owners.
10. **Arabic SEO Strategist** — Local Egyptian search intent (`كارت تقييمات جوجل`, `تقييمات جوجل ماب للمطاعم`, `كارت NFC مصر`), meta titles (50–60 chars) & descriptions (135–155 chars).
11. **CRO Expert** — Above-the-fold clarity on 390px mobile, single dominant CTA, friction removal, compatibility clarity.

### Committee Decisions Log

| Committee | Alpha–Gamma Proposals | Delta Red-Team Attack | Epsilon Final Ruling |
| :--- | :--- | :--- | :--- |
| **1. Site Structure & Funnel** | Alpha: lead all pages directly to WhatsApp order. Gamma: add education + blog + case study anchor before pricing while keeping ONE dominant hero CTA. | **Rejected generic fear-first hooks & unverified claims.** Attacked broken `<img src="/images/kuwi-google-review-card.jpg">` risk and cold `dashboard/error.tsx` white theme. Caught `"أي موبايل"` in `KuwiCardMockup` and `/google-reviews`. | Keep 1 dominant hero CTA per page, add clean KUWI-branded NFC+QR hero card visual (no Google logo, no 5-star badge), add `"ليه KUWI؟"` story + `[DOSE_APPROVAL_PENDING]` proof slot + live `/blog` SEO funnel linked in footer. |
| **2. Messaging & Offers** | Beta: discount first-time buyers by 15%. Hormozi/Hopkins: stack operational gifts (`برمجة قبل الشحن`, `تعديل الرابط أونلاين`, `ورقة المسموح والممنوع في جوجل`, `365 يوم ضمان`) at fixed config prices (`300 / 890 / 2,500 / 600 ج.م`). | **Blocked any discount, fake urgency, review gating, or Maps-ranking promise.** Warned against saying "every phone" or promising "5 stars". | Zero discounts. Frame offer around **zero effort at checkout** (`3 ثواني عند الكاشير`) + **permanent hardware** (`مرة واحدة للأبد بدون اشتراك`) + **honest policy-safe mechanism** (opens official Google review form directly for genuine customer feedback). |
| **3. Egyptian Arabic Copy & Tone** | Copywriter + Wiebe: shift from stiff/fear-heavy lines (`بياخد زباينك!`) to relatable, confident, conversational Egyptian (`عميلك طلع مبسوط؟ خليه يشارك رأيه في 3 ثواني`). | Caught leftover MSA stiffness (`حدث خطأ مؤقت`, `عذراً الصفحة غير موجودة`, `التحكم في البيانات`) and ambiguous privacy wording. | Use friendly, crisp Egyptian colloquial across headlines, FAQs, login/onboarding, error/empty states, and plain-Arabic Privacy TL;DR while preserving exact legal clauses. Keep English only where natural (`NFC`, `QR`, `Leads`, `Google Business Profile`). |
| **4. SEO & Blog** | Arabic SEO Strategist: target high-intent local Egyptian queries for cafes, restaurants, clinics, and salons where Tap (`gettap.co`) publishes mostly English corporate B2B networking posts. | Red-teamed against writing clickbait "get 5-star reviews overnight" or "rank #1 on Google Maps" articles that violate policy and erode trust. | Approve 20-topic Egyptian Arabic SEO roadmap and ship 3 full foundational articles at `/blog` and `/blog/[slug]` with clean OpenGraph & search metadata. |
| **5. Ads (`docs/kuwi-ads-copy.xlsx`)** | Hormozi + Schwartz + Marketer: segment 9-sheet pack across TOF (unaware/problem-aware shop owners), MOF (solution comparison & objections), BOF (ready to order `300/890/2,500` packs). | Enforced strict automated policy scan across all 9 sheets: zero `"أي موبايل"`, zero `"5 نجوم"`, zero `"خصم"`, zero Maps ranking guarantees, explicit `[DOSE_APPROVAL_PENDING]` case study tag. | Approved 9-sheet bilingual-friendly RTL `.xlsx` workbook tagged by funnel stage (`TOF`/`MOF`/`BOF`) and audience (`كافيهات`/`مطاعم`/`عيادات`/`صالونات`/`الكل`), plus clear A/B test sequence. |

---

## 2. STEP 1 — Competitor Study: Tap (`gettap.co`)

| Page | Element | What Tap Does | Why It Works | Weakness & What Customer Feels | How KUWI Does It Better |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Homepage** | Hero & Positioning | Leads with English corporate B2B framing ("Digital Business Cards for Teams", CRM sync, AI meeting notes). | Instantly signals enterprise polish to corporate HR and B2B sales teams. | Cold and abstract for an Egyptian cafe, clinic, or salon owner; feels like SaaS software first, physical card second. | Leads in warm Egyptian Arabic with an instant physical scene at checkout/reception (`لمسة NFC أو مسحة QR`) — simple, human, zero annual lock-in. |
| **Google Reviews Product** | Hardware Showcase & Claim | Sells tabletop stands & card packs positioned around boosting ratings and "5-star review" prompts (`tap display` + bundles ~LE 599–899). | Visualizes the counter interaction clearly and bundles cards in packs for teams. | Aggressive "5-star" wording risks customer skepticism and Google policy friction; English-first UX feels foreign in local shops. | Pocket/counter KUWI NFC+QR cards with clean KUWI brand styling (`#7C3AED` + `#C8FF2E`), zero Google logo, zero 5-star imagery, strictly opening the official Google review form directly. |
| **Pricing & Plans** | Split Hardware vs Recurring SaaS | Splits one-time hardware purchases (LE 350–900+) from recurring per-seat monthly software plans ($2.80/member/mo). | Captures high lifetime value from larger sales teams via recurring per-seat billing. | Small business owners hate recurring dollar subscriptions just to keep a link active. | Transparent one-time EGP packs (`300 / 890 / 2,500 / 600 ج.م`), link updates included without mandatory yearly subscription, plus 365-day replacement/refund guarantee. |
| **FAQ & Compatibility** | Phone Support & App Question | Explains iPhone XR+ / NFC Android support, QR fallback on back, and "no app needed for receiver". | Removes the #1 technical fear cleanly right on the product page. | Buried in secondary FAQ lists; Arabic nuances (thick metal cases, older phones, Android NFC toggle) aren't explained visually at point of hesitation. | Pairs accurate NFC+QR compatibility microcopy with visual iPhone vs Android tap-zone guide (`NfcTapGuide`) right above pricing. |
| **Use Cases / Industries** | Vertical Pages | Focuses on B2B verticals (Real Estate, Finance, Events, NAWY enterprise case study). | Strong proof for large sales teams and conference attendees. | Misses daily hospitality & local-service rituals (cashier handoff at a cafe, reception desk at a dental clinic, mirror/checkout at a salon). | Dedicated Egyptian copy & 9-sheet ad angles for **Cafes, Restaurants, Clinics, and Salons**, plus B2B fleets (`/business`) and Loyalty (`/restaurants`). |
| **Blog (`gettap.co/blogs/networking`)** | Content Formats | Deep English educational posts: Ultimate NFC Guides, Company Rollout playbooks, Scanner comparisons, Case Studies. | Captures high-intent Google search traffic and educates solution-aware buyers. | Almost no native Egyptian colloquial practical guides or Google Review Policy compliance playbooks for local SMEs. | Launches Arabic SEO `/blog` built for Egyptian owners: actionable scripts, policy dos/don'ts, and published Dose Restaurant Zagazig case study. |
| **Checkout & Microcopy** | Conversion Friction | Standard e-commerce "Add to Cart" / self-serve trial signup forms. | Works smoothly for international SaaS self-checkout. | Egyptian cafe/clinic owners prefer ordering via a 30-second WhatsApp confirmation after picking a pack, rather than filling long checkout forms. | Direct WhatsApp pre-filled pack orders + instant digital activation link (`التفعيل الفوري`) before physical delivery arrives. |

---

## 3. STEP 2 — KUWI Repo Gap Analysis (`main` Audit)

| File / Area | Current Weak / Risky Line Found on `main` | Diagnosis (Delta Red Team) | Upgraded Copy Direction |
| :--- | :--- | :--- | :--- |
| `app/layout.tsx` | Basic `title` & `description`; missing `openGraph` and `twitter` metadata. | Sharing `kuwi.eg` links on WhatsApp/Facebook lacks rich, crisp Arabic preview titles/descriptions. | Add full `metadataBase`, `openGraph` (`locale: 'ar_EG'`), and `twitter` summary cards. |
| `app/google-reviews/page.tsx` | Hero uses fear framing (`منافسك اللي أقل منك...`); uses `<img src="/images/kuwi-google-review-card.jpg">`; states `لأي موبايل قديم` / `أي موبايل قديم أو حديث` (L48, L131). | `"أي موبايل"` violates policy accuracy; `<img>` risked showing old card asset; missing dedicated `"ليه KUWI؟"` story, approved Dose proof, and crisp 3-objection block right before pricing. | Replace `<img />` with clean Apple-minimal KUWI NFC+QR visual card; rewrite hero using owner's direct customer-satisfaction hook + `"خلّي العميل يقيّمك في 3 ثواني!"`; replace every `"أي موبايل"` with accurate NFC (iPhone XR+ & NFC Android) + QR camera wording; add story, published Dose proof, and 3 objections. |
| `components/marketing/KuwiCardMockup.tsx` | Lines 55 & 78 say `لمسة واحدة على أي موبايل` and `شغّال على أي موبايل`. | Direct policy violation (`"أي موبايل"`). | Change to accurate, reassuring Egyptian Arabic: `لمسة NFC أو مسحة QR` and `يفتح بلمسة NFC أو كاميرا الـ QR`. |
| `app/page.tsx` | Missing page-level `metadata`; value props & 3-step section are implicit inside solutions/demo rather than a crisp 3-step scan-friendly rhythm + `"ليه KUWI؟"` story. | Skimmers on 390px mobile need instant clarity: what KUWI does, 3 steps, why it exists, and one transparent price expectation. | Add explicit 3-step How It Works + short `"ليه KUWI؟"` story + polished hero/value props/FAQ + page `metadata`. |
| `app/individuals/page.tsx` | Hero uses negative-only question (`ما اتحفظش رقمك؟`); could be warmer and clearer about NFC + QR dual backup. | Too defensive for modern freelancers/doctors/engineers. | Confident warm hero + crisp microcopy preserving `300 ج.م` & `600 ج.م` packs verbatim. |
| `app/business/page.tsx` | Strong custody-transfer pain, but needs sharper value-prop subcopy and OpenGraph metadata. | Slightly wordy descriptions in pillar cards. | Tighten copy for 2-second scan on mobile while keeping all B2B slabs untouched. |
| `app/restaurants/page.tsx` | Good flow, lacks SEO `openGraph` metadata and crisp NFC/QR phone-compatibility precision. | Needs tighter warm tone around repeat cafe/restaurant visits. | Polish copy + `openGraph` metadata without changing pricing or loyalty mechanics. |
| `app/privacy/page.tsx` | Accurate legal clauses, starts somewhat dry (`بنوضحلك هنا بكل شفافية...`). | Visitors checking a card lead form want a 3-line reassurance summary right at the top. | Add friendly 3-bullet "ملخص سريع" at top while keeping all 6 legal sections intact. |
| `app/not-found.tsx` & `app/dashboard/error.tsx` | `not-found.tsx` uses generic `#000000` / `#181818` white buttons; `dashboard/error.tsx` uses light `#FAFAFA` white card + formal MSA (`حدث خطأ مؤقت... يمكنك إعادة المحاولة`). | Breaks KUWI dark brand identity (`#0B0B0F` / `#7C3AED` / `#C8FF2E`) and sounds robotic during a stressed error moment. | Style both in `#0B0B0F` + KUWI glass + `#C8FF2E`/`#7C3AED` buttons with warm reassuring Egyptian Arabic. |
| `MerchantLoginForm.tsx` / `StepByStepCardWizard.tsx` / `UnifiedClientDashboard.tsx` | Generic helper lines (`سجل بالإيميل وكلمة السر...`, `لسه مفيش عملاء سابوا أرقامهم`). | Functional, slightly dry during first-run onboarding and zero-data states. | Warm Egyptian encouragement on signup, onboarding helper hints, and actionable zero-state hints (no logic/layout changes). |

---

## 4. STEP 3 — 10 Hero Headlines, 10 Subheads & `"ليه KUWI؟"` Story

### 10 Hero Headline Options (Google Reviews Flagship `/google-reviews`)
1. عميلك خرج مبسوط من مكانك؟ خليه يشارك رأيه على جوجل في 3 ثواني. *(Selected Winner — Warm, outcome-focused, zero fear, complies 100% with Google review rules)*
2. تقييمات جوجل ماب الحقيقية بتبدأ من لحظة الحساب عند الكاشير.
3. ما تخليش تعب شغلك يضيع — افتح لعميلك صفحة التقييم بلمسة واحدة.
4. كارت KUWI على الكاشير: من حساب الفاتورة لصفحة جوجل في لمسة.
5. بدل ما تشرح لعميلك يدوّر على اسم مكانك… قرّبله الكارت وبس.
6. كل زبون راضي عندك يقدر يكتب تجربته في 3 ثواني — من غير تعقيد.
7. كارت صغير على الكاشير… فرق كبير في ثقة عملائك الجدد على جوجل.
8. خلي عميلك يلاقي صفحة التقييم جاهزة قدّامه قبل ما يقوم من الطاولة.
9. لا تطبيقات ولا بحث طويل — لمسة NFC أو مسحة QR لصفحة جوجل مباشرة.
10. شغلك ممتاز على الأرض؟ خلي سمعتك على جوجل ماب تحكي نفس القصة.

### 10 Subhead Options
1. كارت KUWI بيشتغل بـ NFC على آيفون (XR وأحدث) وأندرويد اللي يدعم NFC، ومعاه QR على الضهر لكاميرا الموبايلات التانية — لمسة واحدة تفتح صفحة التقييم الرسمية على جوجل مباشرة، من غير تطبيقات ولا فلترة. *(Selected Winner — Explains exact mechanism + accurate compatibility + policy safety cleanly)*
2. عميلك يقرّب موبايله أو يمسح الـ QR وهو واقف عند الكاشير، فتفتحله صفحة التقييم الرسمية في 3 ثواني عشان يكتب رأيه الحقيقي بكل سهولة.
3. بدل ما 9 من كل 10 زباين ينسوا يقيّموا بعد ما يمشوا، قدّم الكارت وقت الحساب وخلي خطوة التقييم تاخد ثانية واحدة.
4. بتدفع مرة واحدة 300 ج.م بس للكارت — وتقدر تعدّل رابط فرعك من لوحتك في أي وقت من غير ما تطبع تاني.
5. مصمم خصيصاً للكافيهات والمطاعم والعيادات والصالونات في مصر: شيك على الكاشير، عملي في الاستخدام، ومربوط بفرعك قبل الشحن.
6. من غير برامج ولا إحراج للعميل ولا مخالفة لسياسات جوجل — الكارت بيفتح نموذج جوجل الرسمي زي ما هو.
7. لمسة واحدة عند الويتر أو الاستقبال توفر على عميلك دقيقتين بحث على الخريطة وتخلّي كتابة الرأي ممتعة وسريعة.
8. كل كارت KUWI بيوصلك جاهز ومختبر ومعاه ضمان سنة كاملة واستبدال فوري لو حصل فيه أي مشكلة.
9. اشتري الكارت مرة واحدة وسيبه يشتغل مع فريقك كل يوم، مع رابط مرن يتعدل في ثواني من موبايلك.
10. سهل لدرجة إن عميلك ما بيسألش «أعمل إيه؟» — الكارت والـ QR بيعملوا المهمة لوحدهم في 3 ثواني.

> **Updated Hero Winner (Owner Review Approved):**
> - H1: `عميلك خرج مبسوط من مكانك من غير ما يقيّمك؟ وبس العملاء اللي مش راضيين بيعملوا تقييمات؟`
> - Punchline: `خلّي العميل يقيّمك في 3 ثواني!`
> - Font fix: added preloads for `thmanyahsans-Regular/Bold/Black.woff2` + removed `tracking-tight` from Arabic H1 headings so `Thamanyah Sans` renders uniformly across all pages.

### Short `"ليه KUWI؟"` Story + Published Dose Case Study (Approved by owner 2026-12-02)
> **قصة KUWI في سطرين:** الفكرة بدأت لما شوفنا كافيهات ومطاعم وعيادات في مصر بتقدّم خدمة ممتازة على الأرض، بس على جوجل ماب صفحتها شبه فاضية لإن العميل المبسوط بيمشي ويكسل يدوّر على اسم المكان. عملنا كروت KUWI (NFC + QR) عشان نختصر المشوار في لمسة واحدة وقت الحساب — من غير اشتراكات، من غير تطبيقات، وبالتزام كامل بسياسات جوجل.
>
> **قصة نجاح حقيقية (مطعم Dose — الزقازيق):** بعد وضع كروت KUWI على الكاشير والطاولات وتدريب الفريق على طلب الرأي الصادق وقت الدفع، ارتفعت تقييمات مطعم Dose في الزقازيق من **3 تقييمات إلى أكثر من 24 تقييم** على جوجل في حوالي شهر واحد.

---

## 5. STEP 4 — 20 Arabic SEO Blog Topics (`كافيهات، مطاعم، عيادات، صالونات`)

*(First 3 articles below are implemented in full in Commit 2 inside `lib/blog-articles.ts`, `/blog`, and `/blog/[slug]`.)*

| # | Title | Target Audience | Search Intent | Outline (4 Points) | SEO Meta Title | SEO Meta Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **إزاي تخلي زبون الكافيه أو المطعم يكتب تقييمه على جوجل في ثواني من غير إحراج؟** *(Full Article)* | كافيهات ومطاعم | Commercial / How-To | التوقيت الذهبي وقت الفاتورة · جملة الكاشير البسيطة · ليه البحث بالاسم بيضيّع 90% من التقييمات · دور كارت NFC+QR | تقييمات جوجل للكافيهات والمطاعم في مصر \| مدونة KUWI | دليلك العملي لجمع تقييمات حقيقية على جوجل ماب في الكافيهات والمطاعم بلمسة NFC أو QR بدون إحراج أو مخالفة للسياسات. |
| **2** | **كارت NFC ولا كود QR؟ الفرق العملي وإزاي تستخدم الاتنين في عيادتك أو صالونك** *(Full Article)* | عيادات وصالونات | Comparison / Solution | إزاي الـ NFC بيشتغل · دور الـ QR للموبايلات التانية · ليه وجود التقنيتين مع بعض ضروري · أماكن وضع الكارت عند الاستقبال | الفرق بين كارت NFC وكود QR للعيادات والصالونات \| KUWI | اعرف الفرق العملي بين NFC وQR، وإيه الموبايلات المدعومة، وإزاي توفّر أسهل تجربة تقييم وحفظ رقم في عيادتك أو صالونك. |
| **3** | **دليل المسموح والممنوع في تقييمات جوجل لأصحاب المشاريع في مصر** *(Full Article)* | كل الأنشطة | Policy / Educational | معنى Review Gating وليه ممنوع · الهدايا مقابل التقييم وتأثيرها · الصياغة الصح لطلب التقييم · إزاي ترد على التقييمات السلبية باحترافية | دليل سياسات تقييمات جوجل المسموح والممنوع في مصر \| KUWI | اتعلم القواعد الرسمية لتقييمات جوجل في مصر عشان تحافظ على تقييمات نشاطك بأمان وتبتعد تماماً عن الفلترة أو الحذف. |
| 4 | سكريبت الكاشير في 10 ثواني: تقول إيه للزبون وهو بيدفع؟ | كافيهات ومطاعم | How-To | 3 صيغ لطيفة · أخطاء الويتر · توقيت التقديم · تدريب فريق الصالة | سكريبت طلب التقييم عند الكاشير \| KUWI | 3 جمل بسيطة ومجربة لفريق الكاشير والويتر تساعد الزبون يشارك رأيه على جوجل بود من غير ضغط. |
| 5 | تجهيز ملف Google Business Profile لعيادات الأسنان والتجميل في مصر | عيادات | Local SEO Setup | بيانات العيادة الصحيحة · مواعيد العمل والصور · رابط التقييم الرسمي المباشر · الرد على استفسارات المرضى | تجهيز ملف جوجل بيزنس للعيادات في مصر \| KUWI | خطوات عملية لترتيب صفحة عيادتك على جوجل ماب واستخراج رابط التقييم المباشر لربطه بكارت الاستقبال. |
| 6 | ليه العميل الراضي بيمشي ساكت؟ سيكولوجية التقييم بعد الزيارة | مطاعم وصالونات | Problem-Aware | فجوة التذكر · عامل الوقت في المواصلات · تقليل الاحتكاك من دقيقتين لـ 3 ثواني · لمسة NFC | سيكولوجية تقييمات العملاء بعد الخروج من المحل \| KUWI | ليه أغلب العملاء الراضيين بينسوا يكتبوا تقييم وإزاي تقلل الخطوات لـ 3 ثواني عند الكاشير. |
| 7 | إزاي تديري تقييمات صالون التجميل أو الجيم من غير ما تزعجي العميلة؟ | صالونات | How-To | لحظة المرآة والدفع · خصوصية العميلات · وضع الكارت على الكاونتر · الرد المهذب | كروت تقييمات صالونات التجميل بذكاء ولباقة \| KUWI | خطوات عملية لأصحاب صالونات التجميل في مصر لتشجيع العملاء على مشاركة رأيهم على جوجل بلباقة. |
| 8 | كارت الأعمال الورقي vs كارت NFC + QR: حساب التكلفة على مدار سنة | شركات وأفراد | Commercial Comparison | تكلفة إعادة الطباعة · تغيير المسمى أو الموظف · معدل الضياع · حفظ جهة الاتصال `.vcf` | مقارنة الكارت الورقي وكارت NFC الذكي في مصر \| KUWI | احسبها صح: فرق التكلفة والشكل والعملي بين الكروت الورقية وكروت KUWI NFC+QR على مدار السنة. |
| 9 | موظف المبيعات ساب الشركة؟ إزاي تحفظ علاقاتك وكروتك بدون إعادة طباعة | شركات | B2B Solutions | مشكلة عهدة الكروت · نقل الكارت في 5 ثواني · جمع بيانات المعارض في Excel · توحيد هوية الفريق | إدارة كروت المبيعات ونقل العهدة للشركات \| KUWI | إزاي بوابة شركات KUWI بتحافظ على عملاء المعارض وتنقل الكارت لأي موظف جديد بضغطة زر. |
| 10 | تجربة مطعم Dose في الزقازيق: من 3 لأكتر من 24 تقييم على جوجل في شهر | مطاعم وكافيهات | Proof / BOF | البداية عند 3 تقييمات · توزيع كروت الكاشير والطاولات · التزام الموظفين بالسكريبت · النتيجة: +24 تقييم في شهر | قصة نجاح مطعم Dose مع كروت KUWI \| KUWI | تعرف على تجربة مطعم Dose في الزقازيق مع كروت تقييمات KUWI وكيف زادت تقييماته من 3 إلى +24 تقييم في حوالي شهر. |
| 11 | إزاي تستخرج رابط التقييم المباشر لفرعك على خرائط جوجل في دقيقة | كل الأنشطة | Tutorial | الدخول على Google Business Profile · زر Ask for reviews · اختبار الرابط · ربطه بكارت KUWI | استخراج رابط التقييم المباشر على جوجل في دقيقة \| KUWI | شرح مصور ومبسط لاستخراج رابط تقييم جوجل الرسمي الخاص بمطعمك أو عيادتك وربطه بكارتك. |
| 12 | أخطاء بتمنع قراءة كارت الـ NFC على الموبايلات — وحلها في ثانية | دعم فني / UX | Troubleshooting | مكان الهوائي في آيفون vs أندرويد · الجراب المعدني السميك · تفعيل NFC في أندرويد · استخدام الـ QR | حل مشاكل قراءة NFC على الآيفون والأندرويد \| KUWI | اعرف المكان الصح لتقريب الكارت في آيفون وأندرويد وإزاي الكود المطبوع بيحل أي مشكلة فوراً. |
| 13 | إزاي تحوّل زبون المرة الواحدة في مطعمك لعميل دايم بدون عمولة تطبيقات | مطاعم وكافيهات | Retention / BOF | تكلفة تطبيقات التوصيل · كود الكاشير اليومي للولاء · جمع الأرقام بموافقة الزبون · التحويل للمنيو | نظام ولاء المطاعم والكافيهات بدون عمولة \| KUWI | خطة عملية للمطاعم لبناء قاعدة أرقام زباينها وتشجيعهم على الزيارة المتكررة بكود الكاشير اليومي. |
| 14 | 7 أفكار جاهزة للرد على التقييمات السلبية والإيجابية على جوجل بالمصري | كل الأنشطة | Operations / Scripts | سرعة الرد · امتصاص الغضب بذكاء · دعوة لتصحيح الموقف · شكر العميل السعيد | نماذج الرد على تقييمات جوجل بالمصري \| KUWI | قوالب ردود محترفة ودافية بالمصري على تقييمات العملاء سواء إيجابية أو سلبية لتعزيز الثقة. |
| 15 | ليه كروت البلاستيك المعمرة على الكاشير أفضل من استيكرات الورق؟ | مطاعم وصالونات | Product Fit | تلف الورق مع السوائل · شكل البراند قدام الزبون · القراءة اللاسلكية NFC + QR · مرونة تعديل الرابط | كروت NFC المقاومة للخدش vs الاستيكرات الورقية \| KUWI | مقارنة عملية بين كروت الكاشير البلاستيكية المتينة والاستيكرات العادية في بيئة الكافيهات والصالونات. |
| 16 | دليل التحضير للمعارض والمؤتمرات في القاهرة لفرق المبيعات | شركات | B2B Events | تجهيز الكروت والـ QR · فورم تسجيل الزائر · تصدير Excel آخر اليوم · المتابعة السريعة | دليل فرق المبيعات للمعارض بكروت KUWI الذكية | إزاي فريق مبيعاتك يلم كل بيانات عملاء المعارض في ملف واحد من غير كروت ورقية ضائعة. |
| 17 | الكارت الذكي للدكتور والمحامي والمهندس: إيه البيانات اللي لازم تظهر؟ | أفراد | Profile Optimization | اختيار الاسم واللقب · الواتساب والموقع · زرار حفظ جهة الاتصال · أوضاع الخصوصية | ترتيب الكارت الرقمي للأطباء والمهندسين \| KUWI | إزاي ترتب صفحتك على كارت KUWI الشخصي عشان عميلك يحفظ رقمك ويتواصل معاك بأريحية. |
| 18 | أوضاع الخصوصية الذكية: إزاي تفصل حسابات الشغل عن حياتك الشخصية بكارت واحد | أفراد | Product Feature | وضع العمل (LinkedIn + رقم الشغل) · الوضع الاجتماعي · السويتش اللحظي · الكارت المفقود | فصل حسابات الشغل عن الشخصية بكارت ذكي \| KUWI | استخدم وضع الخصوصية في لوحة KUWI لإظهار أو إخفاء أي رقم أو حساب في لحظتها. |
| 19 | إزاي تقيس أداء كل فرع وكل كاشير بعدد المسحات الفعلي؟ | مطاعم وعيادات متعددة الفروع | Analytics | تخصيص رابط لكل فرع · متابعة المسحات الأسبوعية · مقارنة التزام الفروع · تحسين التوجيه | قياس مسحات فروعك وكاشيراتك لحظياً \| KUWI | استغل تحليلات KUWI عشان تعرف أي فرع بيستعمل كروت التقييمات أكتر وتحسّن نتيجته. |
| 20 | قبل ما تشتري كارت NFC في مصر: 6 أسئلة لازم تتأكد منها | كل الأنشطة | Buyer Checklist | وجود QR احتياطي · تعديل الرابط بعد الطباعة · هل في اشتراك سنوي · الالتزام بسياسات جوجل · ضمان الاستبدال · جودة الطباعة | 6 أسئلة قبل شراء كارت NFC في مصر \| KUWI | دليلك السريع لاختيار كارت NFC+QR موثوق من غير اشتراكات مفاجئة أو قيود على التعديل. |
