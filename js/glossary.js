// قاموس صغير عربي → إنجليزي للمصطلحات الطبية الشائعة.
// الهدف: لو المستخدم كتب بالعربي، نلاقي كلمة إنجليزي تروح لواجهات الأبحاث.
export const GLOSSARY = {
  'التهاب رئوي':'pneumonia','التهاب المفاصل':'arthritis','التهاب الكبد':'hepatitis','التهاب الكلى':'nephritis',
  'التهاب':'inflammation','الحاد':'acute','حاد':'acute','مزمن':'chronic','عدوى':'infection','مناعة':'immunity',
  'بكتيريا':'bacteria','فيروس':'virus','فطريات':'fungi','طفيليات':'parasites','خلية':'cell','خلايا':'cells',
  'نسيج':'tissue','أنسجة':'tissue','عضو':'organ','أعضاء':'organ','دم':'blood','قلب':'heart','رئة':'lung','رئوي':'pulmonary',
  'كبد':'liver','كلى':'kidney','كلوي':'renal','مخ':'brain','دماغ':'brain','عصب':'nerve','أعصاب':'nerve','عضلة':'muscle',
  'عضلات':'muscle','عظم':'bone','عظام':'bone','مفصل':'joint','جلد':'skin','هرمون':'hormone','هرمونات':'hormone',
  'إنزيم':'enzyme','انزيم':'enzyme','بروتين':'protein','سكر':'glucose','دهون':'lipid','ضغط':'pressure',
  'ضغط الدم':'hypertension','سكري':'diabetes','فشل كلوي':'renal failure','فشل القلب':'heart failure','جلطة':'thrombosis',
  'تخثر':'coagulation','نزيف':'hemorrhage','ورم':'tumor','سرطان':'cancer','خبيث':'malignant','حميد':'benign',
  'تشريح':'anatomy','فسيولوجيا':'physiology','باثولوجي':'pathology','فارماكولوجي':'pharmacology',
  'ميكروبيولوجي':'microbiology','دواء':'drug','أدوية':'drug','جرعة':'dose','مضاد حيوي':'antibiotic','مسكن':'analgesic',
  'تخدير':'anesthesia','جراحة':'surgery','تشخيص':'diagnosis','علاج':'treatment','أعراض':'symptoms','علامات':'signs',
  'مرض':'disease','متلازمة':'syndrome','حساسية':'allergy','صدمة':'shock','تليف':'fibrosis','موت الخلايا':'apoptosis',
  'تنفس':'respiration','هضم':'digestion','إفراز':'secretion','امتصاص':'absorption','أيض':'metabolism',
  'خلية تائية':'T cell','خلية بائية':'B cell','جسم مضاد':'antibody','أجسام مضادة':'antibody','مستضد':'antigen',
  'سيتوكين':'cytokine','بلعمة':'phagocytosis','وذمة':'edema','احتقان':'congestion','تليف كبدي':'cirrhosis','قرحة':'ulcer',
  'انسداد':'obstruction','سل':'tuberculosis','ملاريا':'malaria','تيفود':'typhoid','حصبة':'measles','كوليرا':'cholera',
  'سعال':'cough','حمى':'fever','ألم':'pain','قيء':'vomiting','إسهال':'diarrhea','إمساك':'constipation','يرقان':'jaundice',
  'أنيميا':'anemia','نقص حديد':'iron deficiency','صفائح':'platelets','كريات بيضاء':'leukocytes','كريات حمراء':'erythrocytes',
  'هيموجلوبين':'hemoglobin','مستقبل':'receptor','إشارة':'signaling','مسار':'pathway','جين':'gene','جينات':'gene',
  'طفرة':'mutation','وراثة':'inheritance','خلية جذعية':'stem cell','مناعة ذاتية':'autoimmunity','ربو':'asthma',
  'تصلب شرايين':'atherosclerosis','ذبحة':'angina','سكتة دماغية':'stroke','صرع':'epilepsy','صداع نصفي':'migraine',
  'اكتئاب':'depression','قلق':'anxiety','فصام':'schizophrenia','إدمان':'addiction','تغذية':'nutrition','فيتامين':'vitamin',
  'بول':'urine','جهاز مناعي':'immune system','استجابة مناعية':'immune response','التئام':'healing','نخر':'necrosis',
  'تضيق':'stenosis','ارتفاع':'elevation','نقص':'deficiency','زيادة':'increase','ورم خبيث':'malignancy','خزعة':'biopsy',
  'أشعة':'radiology','تحاليل':'laboratory tests','دماغي':'cerebral','عصبي':'neurological','جلدي':'dermatological',
  'غدة':'gland','غدة درقية':'thyroid','كظرية':'adrenal','بنكرياس':'pancreas','طحال':'spleen','معدة':'stomach',
  'أمعاء':'intestine','قولون':'colon','مريء':'esophagus','حنجرة':'larynx','قصبة':'bronchus','حويصلة':'alveoli',
  'شريان':'artery','وريد':'vein','شعيرة':'capillary','لمف':'lymph','نخاع':'marrow','مصل':'serum','بلازما':'plasma',
};

const KEYS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);

export function toEnglishQuery(q = '') {
  if (!/[\u0600-\u06FF]/.test(q)) return q.trim();
  let out = ' ' + q + ' ';
  for (const ar of KEYS) out = out.split(ar).join(' ' + GLOSSARY[ar] + ' ');
  const latin = (out.match(/[A-Za-z][A-Za-z\-]{2,}/g) || []);
  const uniq = [...new Set(latin.map(w => w.toLowerCase()))];
  return uniq.slice(0, 6).join(' ');
}

export function hasArabic(s = '') { return /[\u0600-\u06FF]/.test(s); }
