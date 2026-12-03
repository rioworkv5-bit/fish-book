/* فيش بوك: قواعد الصيد بتاعة المساعد والتنبيهات (وضع التجربة بس).
   ===================================================================
   الملف ده بتاعك يا أحمد. كل الخانات فاضية عن قصد، لأن التطبيق مايخترعش قواعد صيد.
   لما تملا خانة، المساعد والتنبيهات بيستعملوها لوحدهم. اللي فاضي بيتساب ومابيتقالش عنه حاجة.

   إزاي تملا:
     depth:   أقل وأكتر عمق بالمتر بين قوسين مربعين، مثلًا  depth: [20, 40],
              ولو مش عارف سيبها  depth: null,
     methods: طرق الصيد بين علامتين " ومفصولة بفاصلة، مثلًا  methods: ["جيجينج", "قاع"],
     baits:   الطُعم بنفس الطريقة، مثلًا  baits: ["سبيط", "سردين"],
     note:    أي كلمة للريس بين علامتين ", مثلًا  note: "أحسن قبل الفجر",

   الشهور والموسم مش هنا: بتيجي من جدول مواسم السمك اللي في التطبيق (fish_seasons)، عشان مايبقوش مكتوبين مرتين.
   الأسماء لازم تكون نفس أسماء جدول المواسم بالظبط.
   بعد ما تعدل، الاختبار  node tools/test-boat-rules.mjs  بيقولك لو فيه غلطة في الكتابة. */
(function(root){
root.BoatRules={
  version: 1,
  species: {
    'مرجان':    {depth: null, methods: [], baits: [], note: ''},
    'شعور':     {depth: null, methods: [], baits: [], note: ''},
    'ناجل':     {depth: null, methods: [], baits: [], note: ''},
    'كشر':      {depth: null, methods: [], baits: [], note: ''},
    'بهار':     {depth: null, methods: [], baits: [], note: ''},
    'بياض':     {depth: null, methods: [], baits: [], note: ''},
    'عنبرة':    {depth: null, methods: [], baits: [], note: ''},
    'توين':     {depth: null, methods: [], baits: [], note: ''},
    'دراك':     {depth: null, methods: [], baits: [], note: ''},
    'بركودة':   {depth: null, methods: [], baits: [], note: ''},
    'أبو شراع': {depth: null, methods: [], baits: [], note: ''},
    'بلاميطة':  {depth: null, methods: [], baits: [], note: ''},
    'خرمي':     {depth: null, methods: [], baits: [], note: ''}
  }
};
})(typeof window!=='undefined'?window:globalThis);
