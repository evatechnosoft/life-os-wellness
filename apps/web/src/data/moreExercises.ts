import type { Exercise } from '../lib/exercises'

/** Kas adlari; `scripts/build-exercises.mjs` ile uretilen katalogla ayni. */
const MUSCLES = {
  abdominals: 'karın', abductors: 'kalça dış', biceps: 'biseps', calves: 'baldır', chest: 'göğüs', forearms: 'önkol', glutes: 'kalça', hamstrings: 'arka bacak',
  'hip flexors': 'kalça bükücü', lats: 'kanat (latissimus)', 'lower back': 'bel', 'middle back': 'orta sırt', quadriceps: 'ön bacak', shoulders: 'omuz', traps: 'trapez', triceps: 'triseps',
} as const
const TOOLS = { 'body only': 'vücut ağırlığı', dumbbell: 'dambıl', barbell: 'barbell', 'e-z curl bar': 'EZ bar' } as const
type Muscle = keyof typeof MUSCLES

interface Row {
  id: string
  name: string
  en: string
  tool: keyof typeof TOOLS
  level?: 'beginner' | 'intermediate' | 'expert'
  kind?: 'stretching'
  force: 'push' | 'pull' | 'static'
  /** Tek eklem hareketi. */
  single?: true
  work: Muscle[]
  assist?: Muscle[]
  load?: Muscle[]
  steps: string[]
  cue: string
}

const ROWS: Row[] = [
  {
    id: 'Barbell_Squat', name: 'Squat (bar, sırtta)', en: 'Barbell Back Squat', tool: 'barbell', level: 'intermediate', force: 'push', work: ['quadriceps'], assist: ['glutes', 'hamstrings'], load: ['lower back'],
    steps: ['Barı sırtının üst kısmına, omuzların arkasına yerleştir. Ayaklar omuz genişliğinde, uçlar hafif dışa baksın.', 'Nefes al, karnını sık; kalçanı geriye, dizlerini ayak uçlarının yönüne doğru bükerek in.', 'Sırtın düz, topukların yerde kalabildiği kadar in.', 'Nefes vererek bütün ayağınla yeri it ve doğrul.'],
    cue: 'Kafesin güvenlik kollarını en alt noktanın hemen altına ayarla; yalnızsan barı oraya bırakabilirsin.',
  },
  {
    id: 'Bodyweight_Squat', name: 'Squat (vücut ağırlığı)', en: 'Bodyweight Squat', tool: 'body only', force: 'push', work: ['quadriceps'], assist: ['glutes', 'hamstrings'],
    steps: ['Ayaklarını omuz genişliğinde aç, uçları hafif dışa çevir.', 'Nefes alarak arkandaki sandalyeye oturur gibi in; kolların denge için öne uzansın.', 'Topukların yerdeyken rahat inebildiğin yerde dur.', 'Nefes vererek bacaklarınla yeri itip doğrul.'],
    cue: 'Zorlanıyorsan arkana bir sandalye koy, hafifçe değip kalk.',
  },
  {
    id: 'Barbell_Deadlift', name: 'Deadlift (bar)', en: 'Barbell Deadlift', tool: 'barbell', level: 'intermediate', force: 'pull', work: ['glutes', 'hamstrings'], assist: ['quadriceps', 'lower back', 'traps', 'forearms'], load: ['lower back'],
    steps: ['Bar ayağının ortasının üstünde dursun. Kalçanı geriye verip dizlerini bük, barı bacaklarının hemen dışından tut.', 'Göğsünü kaldır, sırtını düzelt, karnını sık; kolların düz ve gergin olsun.', 'Yeri ayaklarınla iterek barı bacaklarına yakın kaldır; kalça ve omuz birlikte yükselsin.', 'Dik durunca bekle, sonra kalçanı geriye vererek barı aynı yoldan indir.'],
    cue: 'Sırtın yuvarlanıyorsa ağırlık fazladır. Önce boş barla öğren.',
  },
  {
    id: 'Pushups', name: 'Şınav', en: 'Push-Up', tool: 'body only', force: 'push', work: ['chest'], assist: ['triceps', 'shoulders', 'abdominals'],
    steps: ['Ellerini omuzdan biraz geniş yere koy, bacaklarını geriye uzat. Baştan topuğa tek çizgi ol.', 'Karnını ve kalçanı sık; nefes alarak göğsünü yere yaklaştır.', 'Dirseklerin gövdenle yaklaşık 45 derece açı yapsın.', 'Nefes vererek yeri it, kollar düzelene kadar yüksel.'],
    cue: 'Kalçan düşmeden yapamıyorsan ellerini bir sehpaya koy.',
  },
  {
    id: 'Incline_Push-Up', name: 'Şınav (eller sehpada)', en: 'Incline Push-Up', tool: 'body only', force: 'push', work: ['chest'], assist: ['triceps', 'shoulders', 'abdominals'],
    steps: ['Ellerini sabit bir sehpanın kenarına omuzdan biraz geniş koy.', 'Ayaklarını geriye al, gövdeni düz bir çizgi yap.', 'Nefes alarak göğsünü sehpanın kenarına yaklaştır.', 'Nefes vererek it ve başlangıca dön.'],
    cue: 'Sehpa kaymamalı. Destek ne kadar yüksekse hareket o kadar kolaydır.',
  },
  {
    id: 'Pullups', name: 'Barfiks (geniş tutuş)', en: 'Pull-Up', tool: 'body only', level: 'intermediate', force: 'pull', work: ['lats'], assist: ['biceps', 'middle back', 'forearms'],
    steps: ['Barı avuçların karşıya bakacak şekilde omuzdan geniş tut ve asıl.', 'Önce omuzlarını kulaklarından uzaklaştır.', 'Nefes vererek dirseklerini aşağı çek, çenen barı geçene kadar yüksel.', 'Nefes alarak yavaşça kolların uzayana kadar in.'],
    cue: 'Henüz çekemiyorsan lat pulldown ile ya da yalnız yavaş iniş yaparak başla.',
  },
  {
    id: 'Chin-Up', name: 'Barfiks (ters tutuş)', en: 'Chin-Up', tool: 'body only', level: 'intermediate', force: 'pull', work: ['lats'], assist: ['biceps', 'middle back', 'forearms'],
    steps: ['Barı avuçların sana bakacak şekilde omuz genişliğinde tut ve asıl.', 'Omuzlarını aşağı al, karnını sık.', 'Nefes vererek göğsünü bara doğru çek.', 'Nefes alarak kontrollü in.'],
    cue: 'Biseps daha çok yardım ettiği için geniş tutuştan genelde kolaydır.',
  },
  {
    id: 'Dips_-_Chest_Version', name: 'Dips (paralel bar)', en: 'Chest Dip', tool: 'body only', level: 'intermediate', force: 'push', work: ['chest'], assist: ['triceps', 'shoulders'], load: ['shoulders'],
    steps: ['Paralel barları tut, kollarını düzeltip gövdeni kaldır.', 'Gövdeni hafif öne eğ, dizlerini bük.', 'Nefes alarak üst kolların yere paralel olana kadar in.', 'Nefes vererek barları iterek yüksel.'],
    cue: 'Omzunun önünde gerilme ya da batma olursa daha az in.',
  },
  {
    id: 'Bench_Dips', name: 'Dips (sehpada)', en: 'Bench Dip', tool: 'body only', force: 'push', work: ['triceps'], assist: ['chest', 'shoulders'], load: ['shoulders'],
    steps: ['Sehpanın kenarına otur, ellerini kalçanın iki yanına koy.', 'Kalçanı sehpanın önüne al; topukların önde, yerde dursun.', 'Nefes alarak dirseklerini geriye bük ve in.', 'Nefes vererek ellerinle sehpayı iterek yüksel.'],
    cue: 'Dirsek 90 dereceye gelince dur. Dizini bükersen kolaylaşır.',
  },
  {
    id: 'Dumbbell_Lunges', name: 'Lunge (öne adım, dambıl)', en: 'Dumbbell Lunge', tool: 'dumbbell', force: 'push', work: ['quadriceps'], assist: ['glutes', 'hamstrings'],
    steps: ['Dambılları iki yanında tut, dik dur.', 'Nefes alarak bir ayağınla büyük bir adım at ve aşağı in.', 'Arka dizin yere yaklaşsın, gövden dik kalsın.', 'Nefes vererek öndeki ayağınla yeri it, başa dön. Sonra diğer bacak.'],
    cue: 'Dengen kayıyorsa önce ağırlıksız, bir yere tutunarak yap.',
  },
  {
    id: 'Dumbbell_Step_Ups', name: 'Basamağa çıkma (dambıl)', en: 'Dumbbell Step-Up', tool: 'dumbbell', force: 'push', work: ['quadriceps'], assist: ['glutes', 'hamstrings'],
    steps: ['Sağlam bir basamağın önünde dur, dambılları yanında tut.', 'Bir ayağını bütünüyle basamağa koy.', 'Nefes vererek o ayağınla it ve basamağa çık.', 'Nefes alarak aynı bacakla yavaşça in.'],
    cue: 'Yerdeki ayağınla zıplama; işi üstteki bacak yapsın.',
  },
  {
    id: 'Bulgarian_Split_Squat', name: 'Bulgar split squat (dambıl)', en: 'Bulgarian Split Squat', tool: 'dumbbell', level: 'intermediate', force: 'push', work: ['quadriceps'], assist: ['glutes', 'hamstrings'],
    steps: ['Sehpaya arkanı dön, bir ayağının üstünü sehpaya koy.', 'Öndeki ayağını dizinin rahat bükülebileceği kadar ileri al.', 'Nefes alarak dik in; arka diz yere yaklaşsın.', 'Nefes vererek öndeki ayağınla yeri it ve yüksel.'],
    cue: 'Ağırlığın öndeki ayağında olsun; arkadaki yalnız denge için.',
  },
  {
    id: 'Standing_Military_Press', name: 'Omuz presi (bar, ayakta)', en: 'Standing Military Press', tool: 'barbell', level: 'intermediate', force: 'push', work: ['shoulders'], assist: ['triceps', 'abdominals'], load: ['lower back'],
    steps: ['Barı omuzdan biraz geniş tut, üst göğsünün önünde başla.', 'Kalçanı ve karnını sık.', 'Nefes vererek barı yukarı it; yüzünü geçerken başını hafif geri al.', 'Kollar düzelince bar başının üstünde olsun. Nefes alarak indir.'],
    cue: 'Belin çukurlaşıyorsa ağırlığı azalt ya da oturarak dambılla yap.',
  },
  {
    id: 'Dumbbell_Shoulder_Press', name: 'Omuz presi (dambıl, oturarak)', en: 'Seated Dumbbell Press', tool: 'dumbbell', force: 'push', work: ['shoulders'], assist: ['triceps'],
    steps: ['Sırt destekli sehpaya otur, dambılları omuz hizasında tut; avuçlar öne baksın.', 'Sırtını mindere yasla, karnını sık.', 'Nefes vererek dambılları yukarı it.', 'Nefes alarak omuz hizasına kadar indir.'],
    cue: 'Dirseklerin tam yanda değil, biraz önde olsun; omza daha rahat gelir.',
  },
  {
    id: 'Bent_Over_Barbell_Row', name: 'Row (bar, eğilerek)', en: 'Bent Over Barbell Row', tool: 'barbell', level: 'intermediate', force: 'pull', work: ['middle back', 'lats'], assist: ['biceps', 'forearms', 'lower back'], load: ['lower back'],
    steps: ['Barı omuzdan biraz geniş tut. Dizlerini hafif bük, kalçanı geriye vererek öne eğil.', 'Sırtın düz, kolların aşağı sarkık olsun.', 'Nefes vererek barı karnına doğru çek, kürek kemiklerini birbirine yaklaştır.', 'Nefes alarak kolların uzayana kadar indir.'],
    cue: 'Gövde açın set boyunca değişmesin. Belin yoruluyorsa göğüs destekli makineyi seç.',
  },
  {
    id: 'One-Arm_Dumbbell_Row', name: 'Row (tek kol dambıl)', en: 'One-Arm Dumbbell Row', tool: 'dumbbell', force: 'pull', work: ['lats', 'middle back'], assist: ['biceps', 'forearms'],
    steps: ['Bir dizini ve aynı taraftaki elini sehpaya koy, diğer ayağın yerde olsun.', 'Sırtını düzelt; dambılı kolun aşağı uzanmış tut.', 'Nefes vererek dirseğini kalçana doğru çek.', 'Nefes alarak yavaşça indir. Set bitince taraf değiştir.'],
    cue: 'Omzunu ve gövdeni çevirerek çekme; sırtın yere paralel kalsın.',
  },
  {
    id: 'Front_Dumbbell_Raise', name: 'Öne kaldırış (dambıl)', en: 'Front Dumbbell Raise', tool: 'dumbbell', force: 'push', single: true, work: ['shoulders'],
    steps: ['Dambılları uyluklarının önünde tut, dik dur.', 'Dirseklerini hafif bükülü sabitle.', 'Nefes vererek kollarını omuz hizasına kadar öne kaldır.', 'Nefes alarak yavaşça indir.'],
    cue: 'Ön omuz göğüs ve omuz preslerinde de çalışır; hafif ağırlık yeter.',
  },
  {
    id: 'Dumbbell_Flyes', name: 'Göğüs açış (dambıl, düz)', en: 'Dumbbell Fly', tool: 'dumbbell', force: 'push', single: true, work: ['chest'], assist: ['shoulders'], load: ['shoulders'],
    steps: ['Sehpaya uzan, dambılları göğsünün üstünde avuçlar birbirine bakacak şekilde tut.', 'Dirseklerini hafif bük ve bu açıyı koru.', 'Nefes alarak kollarını iki yana aç, göğsünde gerilme hissettiğin yerde dur.', 'Nefes vererek bir ağaca sarılır gibi kapat.'],
    cue: 'Pres hareketinden çok daha hafif ağırlık seç.',
  },
  {
    id: 'Dumbbell_Bicep_Curl', name: 'Biseps curl (dambıl)', en: 'Dumbbell Biceps Curl', tool: 'dumbbell', force: 'pull', single: true, work: ['biceps'], assist: ['forearms'],
    steps: ['Dambılları avuçların öne bakacak şekilde iki yanında tut.', 'Dirseklerini gövdenin yanında sabitle.', 'Nefes vererek dambılları omzuna doğru bük.', 'Nefes alarak yavaşça indir.'],
    cue: 'Gövden sallanıyorsa ağırlık fazladır.',
  },
  {
    id: 'Standing_Dumbbell_Triceps_Extension', name: 'Baş üstü triceps (dambıl)', en: 'Dumbbell Overhead Triceps Extension', tool: 'dumbbell', force: 'push', single: true, work: ['triceps'], load: ['shoulders'],
    steps: ['Dambılları başının üstüne kaldır, avuçların birbirine baksın.', 'Dirseklerin yukarı ve öne baksın.', 'Nefes alarak dambılları başının arkasına indir.', 'Nefes vererek kollarını yukarı uzat.'],
    cue: 'Belin çukurlaşıyorsa oturarak yap. Hafif ağırlıkla başla.',
  },
  {
    id: 'EZ-Bar_Skullcrusher', name: 'Yatarak triceps (EZ bar)', en: 'EZ-Bar Skullcrusher', tool: 'e-z curl bar', level: 'intermediate', force: 'push', single: true, work: ['triceps'],
    steps: ['Sehpaya uzan, EZ barı dar tutuşla göğsünün üstünde tut.', 'Üst kollarını sabitle.', 'Nefes alarak dirseklerinden bük, barı başının hemen arkasına indir.', 'Nefes vererek kollarını düzelt.'],
    cue: 'Hafif başla; bar yüzünün üstünden geçer. Mümkünse yanında biri olsun.',
  },
  {
    id: 'Tricep_Dumbbell_Kickback', name: 'Triceps kickback (dambıl)', en: 'Dumbbell Kickback', tool: 'dumbbell', force: 'push', single: true, work: ['triceps'],
    steps: ['Dambılları al, kalçandan öne eğil; sırtın düz kalsın.', 'Üst kollarını gövdene paralel kaldır ve sabitle.', 'Nefes vererek ön kollarını geriye uzat.', 'Kollar düzelince bir saniye bekle, yavaşça dön.'],
    cue: 'Dirseğin aşağı düşmesin; yalnız ön kol hareket etsin.',
  },
  {
    id: 'Palms-Up_Dumbbell_Wrist_Curl', name: 'Bilek curl (dambıl)', en: 'Dumbbell Wrist Curl', tool: 'dumbbell', force: 'pull', single: true, work: ['forearms'],
    steps: ['Otur, ön kollarını uyluklarına koy; avuçlar yukarı, bilekler dizden taşsın.', 'Bileklerini yavaşça aşağı bırak.', 'Nefes vererek avuçlarını kendine doğru bük.', 'Bir saniye bekle, yavaşça indir.'],
    cue: 'Çok hafif ağırlık yeter; hareket yalnız bilekten gelir.',
  },
  {
    id: 'Farmers_Walk', name: 'Çiftçi yürüyüşü (dambıl)', en: "Farmer's Walk", tool: 'dumbbell', force: 'static', work: ['forearms'], assist: ['traps', 'abdominals'],
    steps: ['İki ağır dambılı yerden sırtın düz olarak al.', 'Dik dur, omuzlarını geride ve aşağıda tut.', 'Kısa ve sakin adımlarla yürü.', 'Tutuşun gevşemeden dur, dambılları dizlerinden bükülerek bırak.'],
    cue: 'Nefesini tutma; yürürken düzenli nefes al.',
  },
  {
    id: 'Butt_Lift_Bridge', name: 'Köprü (glute bridge)', en: 'Glute Bridge', tool: 'body only', force: 'push', work: ['glutes'], assist: ['hamstrings'],
    steps: ['Sırtüstü uzan, dizlerini bük, ayaklarını kalça genişliğinde yere bas.', 'Karnını hafifçe sık.', 'Nefes vererek kalçanı omuz ve diz aynı çizgiye gelene kadar kaldır.', 'Kalçanı bir iki saniye sık, yavaşça indir.'],
    cue: 'Arka bacağına kramp giriyorsa topuklarını kalçana biraz yaklaştır.',
  },
  {
    id: 'Glute_Kickback', name: 'Arkaya bacak uzatma', en: 'Glute Kickback', tool: 'body only', force: 'push', single: true, work: ['glutes'], assist: ['hamstrings'],
    steps: ['Dört ayak duruşuna geç: eller omuz, dizler kalça altında.', 'Karnını sık, sırtını düz tut.', 'Nefes vererek bir bacağını geriye ve yukarı uzat.', 'Kalçanı sık, yavaşça dön. Sonra diğer bacak.'],
    cue: 'Bacağı belin çukurlaşmadan kaldırabildiğin kadar kaldır.',
  },
  {
    id: 'Hyperextensions_Back_Extensions', name: 'Sırt uzatma (45° sehpa)', en: 'Back Extension', tool: 'body only', force: 'pull', work: ['lower back'], assist: ['glutes', 'hamstrings'],
    steps: ['Pedi kalça kemiğinin hemen altına ayarla, ayak bileklerini rulonun altına yerleştir.', 'Kollarını göğsünde birleştir.', 'Nefes alarak kalçandan öne eğil.', 'Nefes vererek gövden bacaklarınla düz çizgi olana kadar yüksel.'],
    cue: 'Düz çizgide dur, daha geriye gitme.',
  },
  {
    id: 'Superman', name: 'Superman (yüzüstü)', en: 'Superman', tool: 'body only', force: 'static', work: ['lower back'], assist: ['glutes'],
    steps: ['Yüzüstü uzan, kollarını öne uzat.', 'Kalçanı sık.', 'Nefes vererek kollarını, göğsünü ve bacaklarını birkaç santim kaldır.', 'İki üç saniye tut, yavaşça indir.'],
    cue: 'Yükseklik değil, uzama hedefin olsun; boynunu geriye atma.',
  },
  {
    id: 'Bird_Dog', name: 'Kuş-köpek (çapraz uzanma)', en: 'Bird Dog', tool: 'body only', force: 'static', work: ['lower back'], assist: ['abdominals', 'glutes'],
    steps: ['Dört ayak duruşuna geç: eller omuz, dizler kalça altında.', 'Karnını sık, sırtını düz tut.', 'Bir kolunu öne, karşı bacağını geriye uzat.', 'Birkaç saniye tut, yavaşça dön ve taraf değiştir.'],
    cue: 'Belinin üstünde bir bardak su varmış gibi düşün; dökülmesin.',
  },
  {
    id: 'Crunches', name: 'Mekik (crunch)', en: 'Crunch', tool: 'body only', force: 'pull', single: true, work: ['abdominals'],
    steps: ['Sırtüstü uzan, dizlerini bük, ayaklarını yere bas.', 'Ellerini başının yanına hafifçe koy.', 'Nefes vererek kürek kemiklerini yerden kaldır, kaburgalarını kalçana yaklaştır.', 'Nefes alarak yavaşça in.'],
    cue: 'Belin yerde kalsın. Başını ellerinle çekme.',
  },
  {
    id: 'Lying_Leg_Raise', name: 'Bacak kaldırma (yatarak)', en: 'Lying Leg Raise', tool: 'body only', level: 'intermediate', force: 'pull', work: ['abdominals'], assist: ['hip flexors'], load: ['lower back'],
    steps: ['Sırtüstü uzan, kollarını yanına koy.', 'Belini yere bastır, bacaklarını birleştir.', 'Nefes vererek bacaklarını dik olana kadar kaldır.', 'Nefes alarak belin yerden kalkmadan inebildiğin yere kadar indir.'],
    cue: 'Belin kalkıyorsa dizlerini bük ya da daha az in.',
  },
  {
    id: 'Side_Bridge', name: 'Yan plank', en: 'Side Plank', tool: 'body only', force: 'static', work: ['abdominals'], assist: ['abductors', 'shoulders'], load: ['shoulders'],
    steps: ['Yan uzan, dirseğini omzunun tam altına koy.', 'Ayaklarını üst üste yerleştir.', 'Kalçanı kaldır; baştan ayağa düz çizgi ol.', 'Nefes alıp vererek tut, sonra taraf değiştir.'],
    cue: 'Zorlanıyorsan alttaki dizini büküp yerde bırak.',
  },
  {
    id: 'Mountain_Climbers', name: 'Dağcı (mountain climber)', en: 'Mountain Climber', tool: 'body only', force: 'static', work: ['abdominals'], assist: ['hip flexors', 'shoulders'],
    steps: ['Şınav başlangıç duruşuna geç, eller omuz altında.', 'Karnını sık, gövdeni düz tut.', 'Bir dizini göğsüne çek.', 'Geri götürürken diğer dizini çek; düzenli nefes al.'],
    cue: 'Önce yavaş öğren, kalçan sabit kalıyorsa hızlan.',
  },
  {
    id: 'Hamstring_Stretch', name: 'Arka bacak germe (ayakta)', en: 'Standing Hamstring Stretch', tool: 'body only', kind: 'stretching', force: 'static', single: true, work: ['hamstrings'],
    steps: ['Bir ayağının topuğunu öne koy, parmak ucunu yukarı kaldır.', 'Arkadaki dizini hafif bük, ellerini uyluğuna koy.', 'Sırtın düz, kalçanı geriye vererek öne eğil.', 'Gerilme hissettiğin yerde 20-30 saniye kal, sonra bacak değiştir.'],
    cue: 'Ağrı değil, hafif bir gerilme hisset. Yaylanma.',
  },
  {
    id: 'Standing_Quad_Stretch', name: 'Ön bacak germe (ayakta)', en: 'Standing Quad Stretch', tool: 'body only', kind: 'stretching', force: 'static', single: true, work: ['quadriceps'], assist: ['hip flexors'],
    steps: ['Bir yere tutunarak dik dur.', 'Bir dizini bük, ayağını aynı taraftaki elinle tut.', 'Topuğunu kalçana yaklaştır; dizler yan yana kalsın.', '20-30 saniye tut, sonra bacak değiştir.'],
    cue: 'Dizini yana açma, belini çukurlaştırma.',
  },
  {
    id: 'Childs_Pose', name: 'Çocuk duruşu (sırt germe)', en: "Child's Pose", tool: 'body only', kind: 'stretching', force: 'static', work: ['lower back'], assist: ['lats'],
    steps: ['Dizlerinin üstünde, ellerin önde yerde başla.', 'Ellerin yerinde kalsın, kalçanı topuklarına doğru geri götür.', 'Alnını yere yaklaştır, kollarını uzat.', 'Sakin nefes alarak 20-30 saniye kal.'],
    cue: 'Dizin rahatsız olursa kalçanla topuğunun arasına yastık koy.',
  },
  {
    id: 'Standing_Calf_Stretch', name: 'Baldır germe (duvarda)', en: 'Standing Calf Stretch', tool: 'body only', kind: 'stretching', force: 'static', single: true, work: ['calves'],
    steps: ['Ellerini omuz hizasında duvara koy.', 'Bir ayağını geriye al, topuğunu yere bas.', 'Arka dizin düzken öndeki dizini bükerek duvara yaklaş.', '20-30 saniye kal, sonra bacak değiştir.'],
    cue: 'Arkadaki ayağının ucu duvara baksın, topuğu kalkmasın.',
  },
]

/** Magaza surumunun ek hareketleri; figurleri `lib/figure/moreMoves.ts` icinde. */
export const MORE_EXERCISES: Exercise[] = ROWS.map(({ id, name, en, tool, level = 'beginner', kind = 'strength', force, single, work, assist = [], load = [], steps, cue }) => ({
  id, name, name_en: en, equipment: tool, equipment_tr: TOOLS[tool], level, mechanic: single ? 'isolation' : 'compound', category: kind, force,
  primary: work, primary_tr: work.map((m) => MUSCLES[m]), secondary: assist, secondary_tr: assist.map((m) => MUSCLES[m]), load, instructions: steps, cue, media: [], focus: [],
}))
