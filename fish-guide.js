/* دليل السمك والطُعم (وضع التجربة بس)
   لكل نوع: الطبقة اللي بيعوم فيها (فوق / وسط / قاع)، وعمق المية تحت المركب اللي بيتلاقى فيه غالبًا (w: من، لـ بالمتر)،
   والطُعم والطريقة وأحسن وقت. الأرقام تقريبية من معلومات عامة عن صيد البحر الأحمر، ومحتاجة تتأكد من صيادين الغردقة.
   الاسم لازم يطابق اسم النوع في جدول المواسم (SPECIES) عشان الموسم والنجمة يشتغلوا. */
window.FISH_LAYERS = [
  { id: 'top', name: 'الفوق', range: 'من السطح لـ 15 متر', note: 'سمك سريع بيجري ورا السردين والسمك الصغير. بيتصاد بالجر ورا المركب.' },
  { id: 'mid', name: 'الوسط', range: 'من 15 لـ 50 متر', note: 'سمك بيلف حوالين الشعاب والحواف العميقة. بيتصاد بالجيجينج والطعم الحي.' },
  { id: 'bot', name: 'القاع والشعاب', range: 'على الصخر والمرجان والرملة', note: 'سمك بيعيش جنب القاع. بيتصاد بالصيد القاعي والجيجينج العميق.' }
];

window.FISH_GUIDE = [
  { name: 'توين', main: ['holes'], hab: ['holes', 'open'], en: 'Tuna', layer: 'top', w: [80, 2000], where: 'المية العميقة المفتوحة بعيد عن الشعاب', bait: ['ريش', 'سبونات', 'سردين'], how: 'تروللينج (جر ورا المركب)', time: 'الفجر وقبل المغرب' },
  { name: 'دراك', hab: ['edge', 'open'], en: 'Kingfish', layer: 'top', w: [15, 200], where: 'حواف الشعاب والمية المفتوحة جنبها', bait: ['سبونات', 'سمكة حية', 'ريش'], how: 'تروللينج', time: 'الصبح بدري والعصر' },
  { name: 'أبو شراع', hab: ['open'], en: 'Sailfish', layer: 'top', w: [100, 2000], where: 'المية العميقة بعيد عن البر', bait: ['ريش كبير', 'سمكة حية'], how: 'تروللينج', time: 'الصبح' },
  { name: 'بلاميطة', hab: ['open'], en: 'Bonito', layer: 'top', w: [50, 2000], where: 'المية المفتوحة، بتمشي في أسراب', bait: ['ريش', 'سبونات صغيرة'], how: 'تروللينج وسبون رمي', time: 'الفجر وقبل المغرب' },
  { name: 'بركودة', hab: ['edge', 'reef', 'open'], en: 'Barracuda', layer: 'top', w: [5, 150], where: 'حواف الشعاب والمداخل', bait: ['ريش', 'سبونات', 'سمكة حية'], how: 'تروللينج ورمي', time: 'الفجر والمغرب' },
  { name: 'بياض', hab: ['reef', 'edge', 'sand'], en: 'Trevally', layer: 'mid', w: [2, 100], where: 'حوالين الشعاب وفوقها، وساعات على السطح', bait: ['سمكة حية', 'بوبر', 'سبونات'], how: 'بوبينج وجيجينج وطعم حي', time: 'الفجر والمغرب' },
  { name: 'عنبرة', hab: ['edge', 'open'], en: 'Amberjack', layer: 'mid', w: [30, 250], where: 'الشعاب العميقة والحواف اللي بتنزل فجأة', bait: ['سمكة حية', 'جيجات', 'سبيط'], how: 'جيجينج وطعم حي', time: 'الصبح بدري والعصر' },
  { name: 'مرجان', main: ['edge'], hab: ['edge', 'sand', 'grass', 'rock'], en: 'Sea bream', layer: 'bot', w: [15, 80], where: 'القاع الرملي والصخر جنب الشعاب', bait: ['سبيط', 'جمبري', 'سردين مقطع'], how: 'صيد قاع', time: 'الصبح والعصر' },
  { name: 'شعور', main: ['edge'], hab: ['edge', 'sand', 'grass', 'mud'], en: 'Emperor', layer: 'bot', w: [5, 60], where: 'الرملة جنب الشعاب', bait: ['سبيط', 'كابوريا', 'سردين'], how: 'صيد قاع', time: 'بعد المغرب والليل، وأحسنه الليالي القمرية' },
  { name: 'ناجل', main: ['holes'], hab: ['holes', 'reef', 'edge', 'rock'], en: 'Coral trout', layer: 'bot', w: [5, 80], where: 'جوه الشعاب وحواليها', bait: ['سمكة حية', 'سبيط'], how: 'صيد قاع وجيجينج', time: 'الفجر' },
  { name: 'كشر', main: ['holes'], hab: ['holes', 'reef', 'rock', 'edge'], en: 'Grouper', layer: 'bot', w: [10, 200], where: 'القاع الصخري والشعاب العميقة', bait: ['سمكة حية', 'سبيط', 'سردين'], how: 'جيجينج عميق وصيد قاع', time: 'الصبح بدري' },
  { name: 'بهار', hab: ['edge', 'rock'], en: 'Red snapper', layer: 'bot', w: [20, 200], where: 'حواف الشعاب العميقة', bait: ['سمكة حية', 'سبيط'], how: 'صيد قاع', time: 'الليل والفجر' },
  { name: 'خرمي', hab: ['sand', 'reef'], en: '', layer: 'bot', w: [5, 60], where: 'جنب الشعاب، بيطلع مع موسم الشعور', bait: ['سبيط', 'سردين'], how: 'صيد قاع', time: 'بعد المغرب' },
  /* أنواع الشعب (فوق الشعاب). الاسم زي ما الصيادين بيقولوه. الطُعم والوقت والمدى تقريبي لحد ما يتأكدوا من صيادين الغردقة */
  { name: 'ابلولو', main: ['reef'], hab: ['reef', 'edge'], en: '', layer: 'bot', w: [2, 40], where: 'فوق الشعاب وجواها', bait: ['سبيط', 'سردين'], how: 'صيد قاع', time: 'الصبح' },
  { name: 'كشر أحمر', main: ['reef'], hab: ['reef', 'rock', 'edge'], en: 'Red grouper', layer: 'bot', w: [8, 120], where: 'فوق الشعب والقاع الصخري جنبها', bait: ['سمكة حية', 'سبيط'], how: 'جيجينج عميق وصيد قاع', time: 'الصبح بدري' },
  { name: 'شعور بونجز', main: ['reef'], hab: ['reef', 'edge'], en: '', layer: 'bot', w: [5, 60], where: 'فوق الشعاب وحواف القاع', bait: ['سبيط', 'سردين'], how: 'صيد قاع', time: 'الصبح والعصر' },
  /* الرملة الضحلة جنب الشعاب (مش على الشعب نفسه). الطُعم والوقت والمدى تقريبي لحد ما يتأكدوا من صيادين الغردقة */
  /* الأسماك الكبيرة اللي بتسكن الجحور في الشعب الكبيرة. الطُعم والوقت والمدى تقريبي لحد ما يتأكدوا من صيادين الغردقة */
  { name: 'شرايف', main: ['holes'], hab: ['holes'], en: '', layer: 'bot', w: [10, 120], where: 'جوه جحور الشعب الكبيرة', bait: ['سمكة حية', 'سبيط'], how: 'جيجينج عميق', time: 'الصبح بدري' },
  { name: 'دريني', main: ['sand'], hab: ['sand'], en: '', layer: 'bot', w: [2, 15], where: 'الرملة الضحلة على مسافات صغيرة', bait: ['سبيط', 'جمبري'], how: 'صيد قاع', time: 'الصبح والعصر' }
];

/* السمك اللي ممكن يتلاقى في مية عمقها d متر. inSeason: دالة بترجع true لو النوع في موسمه.
   الترتيب: اللي في موسمه الأول، وبعدين اللي العمق ده في نص مداه. */
window.fishForDepth = function (d, inSeason) {
  if (!(d >= 2)) return [];
  const g = window.FISH_GUIDE || [];
  return g.filter(f => d >= f.w[0] && d <= f.w[1])
    .map(f => {
      const s = inSeason && inSeason(f.name) ? 1 : 0;
      const lo = Math.log(f.w[0]), hi = Math.log(f.w[1]), mid = (lo + hi) / 2, fit = 1 - Math.abs(Math.log(d) - mid) / ((hi - lo) / 2 || 1);
      return { f, s, k: s * 10 + fit };
    })
    .sort((a, b) => b.k - a.k).map(x => x.f);
};

/* أنواع القاع: الكود من data/habitat (أطلس ألن للشعاب)، و«مية مفتوحة» من العمق لما مفيش أطلس */
window.FISH_HABS = { reef: 'شعب', edge: 'حرف الشعب', rock: 'صخر ودبش', sand: 'رملة', grass: 'حشايش', mud: 'رملة وطين', holes: 'شعب كبيرة بجحور', open: 'مية مفتوحة' };
window.HAB_CODES = ['', 'reef', 'edge', 'rock', 'sand', 'grass', 'mud', 'holes'];

/* السمك على قاع معيّن. الترتيب: اللي العمق في مداه الأول، بعده الأساسي للقاع ده (main)، بعده اللي في موسمه، بعده اللي القاع ده أول قاع عنده */
window.fishForSpot = function (d, hab, inSeason) {
  if (!hab) return window.fishForDepth(d, inSeason);
  const g = window.FISH_GUIDE || [];
  return g.filter(f => f.hab && f.hab.includes(hab))
    .map(f => {
      const s = inSeason && inSeason(f.name) ? 1 : 0, first = f.hab.length - f.hab.indexOf(hab), inD = d >= f.w[0] * 0.7 && d <= f.w[1] ? 1 : 0, main = f.main && f.main.includes(hab) ? 1 : 0;
      return { f, k: inD * 100 + main * 50 + s * 10 + first };
    })
    .sort((a, b) => b.k - a.k).map(x => x.f);
};
