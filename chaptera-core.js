/* Chaptera — общий файл для сайта (index.html) и админ-панели (admin.html):
   вопросы опроса на трёх языках, формат заявки, хранение заявок и точка отправки на сервер. */
(() => {
'use strict';

/* ================= НАСТРОЙКИ ================= */
// Ключ, под которым заявки лежат в localStorage браузера.
const ORDERS_KEY = 'chaptera:orders';
// Адрес приёма заявок: ссылка веб-приложения Google Apps Script (…/exec) из вашей Google Таблицы
// (код скрипта — google-apps-script/Code.gs). Если оставить пусто — заявки сохраняются только в браузере клиента.
// Таблица: https://docs.google.com/spreadsheets/d/1fiJzXdHnfFs7EnPT6R48UGYPM3Ekf8-K2wd3KZQBQ4Q/edit
const ORDER_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwPnDLeslfhN0WSu9owabQPuDdURq8oGUCXqplrsHbdqLqBxHy3qVGo6k1cuTNpi02P/exec';

/* ================= ОПРОС: 14 вопросов (HY / EN / RU) ================= */
// t: text | one | multi; req — обязательный; other — последний вариант «Другое» с полем; split — где начинаются жанры
const QM = [
  {t:'text'}, {t:'one',req:1}, {t:'one',req:1}, {t:'text'}, {t:'text'},
  {t:'one',other:1}, {t:'one'}, {t:'multi',req:1}, {t:'one'}, {t:'one'},
  {t:'multi',other:1,split:10}, {t:'one'}, {t:'multi',req:1}, {t:'multi',req:1}
];
const PRICE = {std:'18 500 ֏', prem:'35 000 ֏'};
const QZ = {
ru:{ ui:{step:'Вопрос {n} из {t}',checkout:'Оформление заказа',back:'Назад',next:'Далее',submit:'Подтвердить заказ',close:'Закрыть',
  one:'Выберите один вариант',multi:'Можно выбрать несколько вариантов',optional:'Необязательно, но так подбор будет точнее',textPh:'Ваш ответ…',otherPh:'Уточните свой вариант…',genres:'Жанры',
  req:'Пожалуйста, выберите хотя бы один вариант.',cardReq:'Напишите текст для открытки.',ctReq:'Заполните обязательные поля.',emailBad:'Проверьте адрес электронной почты.',phoneBad:'Проверьте номер телефона.',
  pmTitle:'Ваше дополнение',pmLead:'Выберите, что положить в Премиум-ящик рядом с книгой, и напишите текст для персональной открытки.',
  ctTitle:'Контактные данные',ctLead:'Куда доставить книгу, подобранную втайне.',first:'Имя',last:'Фамилия',email:'Электронная почта',phone:'Телефон',zip:'Почтовый индекс',about:'Дополнительная информация о себе',
  smTitle:'Сводка заказа',tariff:'Тариф',answers:'Ответы на опрос',addon:'Дополнение',card:'Текст открытки',contacts:'Контакты',orderNo:'Номер заявки',
  note:'Онлайн-отправка и оплата заказов скоро появятся. Пока скопируйте сводку и отправьте её Chaptera.',copy:'Копировать сводку',copied:'Сводка скопирована',copyFail:'Не удалось скопировать — выделите текст вручную'},
 q:[
  {q:'Представь, что после прочтения книга должна надолго остаться в твоих мыслях. Что заставит тебя никогда её не забыть?'},
  {q:'Что бы ты хотел, чтобы дала тебе эта книга?',o:['Новые знания','Возможность лучше узнать себя','Ощущение оказаться в новом мире','Возможность взглянуть на жизнь под другим углом','Эмоциональный опыт','Возможность просто приятно провести время','То, что я пока не могу объяснить']},
  {q:'Какую концовку ты предпочитаешь?',o:['Неожиданную и шокирующую','Глубокую и дающую повод задуматься','Радостную и позитивную','Грустную и трогательную','Открытый финал, позволяющий сделать вывод самому','Неважно']},
  {q:'Есть ли жанр, тема или содержание, которые ты не любишь или не хочешь встретить в книге?'},
  {q:'Есть ли автор или книга, которую ты особенно любишь? Почему?'},
  {q:'На каком языке ты бы хотел книгу?',o:['Армянский','Русский','Английский','Другое']},
  {q:'Предпочитаешь реальные истории или вымышленные?',o:['Основанные на реальных событиях','Полностью вымышленные','И те, и другие']},
  {q:'Книги о какой эпохе или мире тебя интересуют?',o:['Современный мир','Прошлое и исторические эпохи','Будущее и технологичные миры','Фантастические и вымышленные миры','Неважно']},
  {q:'Насколько длинную книгу ты предпочитаешь?',o:['До 200 страниц','200–350 страниц','Больше 350 страниц','Неважно']},
  {q:'Насколько сложную книгу ты хотел бы прочитать?',o:['Лёгкую и простую для чтения','Средней сложности','Глубокую и требующую анализа','Неважно, если книгу стоит прочитать']},
  {q:'Какие темы и жанры тебе интересны?',o:['Человеческая психология','Смысл жизни и существование','Дружба и верность','Любовь и отношения','Общество и несправедливость','Самопознание и саморазвитие','Тайны и заговоры','Тёмные стороны человека','Будущее и технологии','Свобода и выбор',
    'Детектив и приключения','Психологический роман','Фэнтези','Научная фантастика','Философский роман','Романтический роман','Драма','Триллер','Исторический роман','Другое']},
  {q:'Какого главного героя ты предпочитаешь?',o:['Умного и аналитичного','Загадочного и закрытого','Бунтарского и свободомыслящего','Обычного человека с необычной историей','Героя, который борется сам с собой','Для меня неважно, если персонаж интересный']},
  {q:'Что сильнее всего привлекает тебя в книгах?',o:['Глубокие персонажи','Психологический анализ','Философские идеи','Неожиданная развязка','Важные уроки о жизни','Уникальный стиль автора','Увлекательный сюжет']},
  {q:'Что ты хочешь чувствовать во время чтения книги?',o:['Напряжение и интерес','Глубокие мысли и вопросы','Вдохновение и мотивацию','Грусть и волнение','Радость и лёгкость','Удивление и неожиданные открытия','Хочу, чтобы книга изменила моё мировоззрение']}
 ]},
en:{ ui:{step:'Question {n} of {t}',checkout:'Checkout',back:'Back',next:'Next',submit:'Confirm order',close:'Close',
  one:'Choose one option',multi:'You can choose several options',optional:'Optional, but it makes the selection more precise',textPh:'Your answer…',otherPh:'Tell us more…',genres:'Genres',
  req:'Please choose at least one option.',cardReq:'Please write the text for your card.',ctReq:'Please fill in the required fields.',emailBad:'Please check your email address.',phoneBad:'Please check your phone number.',
  pmTitle:'Your extra',pmLead:'Choose what goes into the Premium box next to the book, and write the text for your personal card.',
  ctTitle:'Contact details',ctLead:'Where should we deliver the book chosen for you in secret?',first:'First name',last:'Last name',email:'Email',phone:'Phone',zip:'Postal code',about:'Anything else about yourself',
  smTitle:'Order summary',tariff:'Plan',answers:'Questionnaire answers',addon:'Extra',card:'Card text',contacts:'Contacts',orderNo:'Order number',
  note:'Online ordering and payment are coming soon. For now, copy the summary and send it to Chaptera.',copy:'Copy summary',copied:'Summary copied',copyFail:'Could not copy — please select the text manually'},
 q:[
  {q:'Imagine that after reading, a book must stay in your mind for a long time. What would make you never forget it?'},
  {q:'What would you want this book to give you?',o:['New knowledge','A chance to know myself better','The feeling of entering a new world','A chance to look at life from a different angle','An emotional experience','Simply a chance to spend pleasant time',"Something I can't explain yet"]},
  {q:'What kind of ending do you prefer?',o:['Unexpected and shocking','Deep and thought-provoking','Joyful and positive','Sad and moving','An open ending that lets me draw my own conclusion',"Doesn't matter"]},
  {q:"Is there a genre, theme, or content you dislike or don't want to encounter in a book?"},
  {q:'Is there an author or book you especially love? Why?'},
  {q:'In what language would you like the book?',o:['Armenian','Russian','English','Other']},
  {q:'Do you prefer real stories or fictional ones?',o:['Based on real events','Completely fictional','Both']},
  {q:'What era or world are you interested in reading about?',o:['The modern world','Past and historical eras','Future and technological worlds','Fantastic and fictional worlds',"Doesn't matter"]},
  {q:'How long of a book do you prefer?',o:['Up to 200 pages','200–350 pages','Over 350 pages',"Doesn't matter"]},
  {q:'How complex a book would you like to read?',o:['Light and easy to read','Medium complexity','Deep and analytical',"Doesn't matter if the book is worth reading"]},
  {q:'What themes and genres interest you?',o:['Human psychology','Meaning of life and existence','Friendship and loyalty','Love and relationships','Society and injustice','Self-discovery and self-development','Secrets and conspiracies','Dark sides of human nature','Future and technologies','Freedom and choice',
    'Detective & adventure','Psychological fiction','Fantasy','Science fiction','Philosophical fiction','Romance','Drama','Thriller','Historical fiction','Other']},
  {q:'What kind of main protagonist do you prefer?',o:['Smart and analytical','Mysterious and reserved','Rebellious and free-spirited','An ordinary person with an unusual story','A hero fighting against themselves',"Doesn't matter to me as long as the character is interesting"]},
  {q:'What attracts you most in books?',o:['Deep characters','Psychological analysis','Philosophical ideas','An unexpected ending','Important life lessons',"The author's unique style",'An engaging plot']},
  {q:'What do you want to feel while reading the book?',o:['Tension and intrigue','Deep thoughts and questions','Inspiration and motivation','Sadness and emotion','Joy and lightness','Surprise and unexpected revelations','I want the book to change my worldview']}
 ]},
hy:{ ui:{step:'Հարց {n}՝ {t}-ից',checkout:'Պատվերի ձևակերպում',back:'Հետ',next:'Առաջ',submit:'Հաստատել պատվերը',close:'Փակել',
  one:'Ընտրեք մեկ տարբերակ',multi:'Կարող եք ընտրել մի քանի տարբերակ',optional:'Պարտադիր չէ, բայց այդպես ընտրությունն ավելի ճշգրիտ կլինի',textPh:'Ձեր պատասխանը…',otherPh:'Նշեք ձեր տարբերակը…',genres:'Ժանրեր',
  req:'Խնդրում ենք ընտրել առնվազն մեկ տարբերակ։',cardReq:'Գրեք բացիկի տեքստը։',ctReq:'Լրացրեք պարտադիր դաշտերը։',emailBad:'Ստուգեք էլ. փոստի հասցեն։',phoneBad:'Ստուգեք հեռախոսահամարը։',
  pmTitle:'Ձեր հավելումը',pmLead:'Ընտրեք, թե ինչ դնենք Պրեմիում արկղում գրքի կողքին, և գրեք անձնական բացիկի տեքստը։',
  ctTitle:'Կոնտակտային տվյալներ',ctLead:'Ուր առաքենք գաղտնի ընտրված գիրքը։',first:'Անուն',last:'Ազգանուն',email:'Էլ. փոստ',phone:'Հեռախոս',zip:'Փոստային ինդեքս',about:'Լրացուցիչ տեղեկություն ձեր մասին',
  smTitle:'Պատվերի ամփոփում',tariff:'Սակագին',answers:'Հարցման պատասխաններ',addon:'Հավելում',card:'Բացիկի տեքստ',contacts:'Կոնտակտներ',orderNo:'Հայտի համար',
  note:'Առցանց պատվերն ու վճարումը շուտով կհայտնվեն։ Առայժմ պատճենեք ամփոփումը և ուղարկեք Chaptera-ին։',copy:'Պատճենել ամփոփումը',copied:'Ամփոփումը պատճենված է',copyFail:'Չհաջողվեց պատճենել, ընտրեք տեքստը ձեռքով'},
 q:[
  {q:'Պատկերացրո՛ւ, որ կարդալուց հետո գիրքը պետք է երկար մնա մտքումդ։ Ի՞նչը կստիպի քեզ այն երբեք չմոռանալ։'},
  {q:'Ի՞նչ կցանկանայիր, որ այս գիրքը քեզ տար։',o:['Նոր գիտելիքներ','Ինձ ավելի լավ ճանաչելու հնարավորություն','Նոր աշխարհում հայտնվելու զգացողություն','Կյանքին այլ տեսանկյունից նայելու հնարավորություն','Հուզական փորձառություն','Պարզապես հաճելի ժամանակ անցկացնելու հնարավորություն','Մի բան, որը դեռ չեմ կարող բացատրել']},
  {q:'Ինչպիսի՞ ավարտ ես նախընտրում։',o:['Անսպասելի և շոկային','Խորիմաստ և մտածելու տեղիք տվող','Ուրախ և դրական','Տխուր և հուզիչ','Բաց ավարտ, որը թույլ է տալիս ինքս եզրակացություն անել','Կարևոր չէ']},
  {q:'Կա՞ ժանր, թեմա կամ բովանդակություն, որը չես սիրում կամ չես ցանկանում հանդիպել գրքում։'},
  {q:'Կա՞ հեղինակ կամ գիրք, որը հատկապես սիրում ես։ Ինչո՞ւ։'},
  {q:'Ի՞նչ լեզվով կցանկանայիր գիրքը։',o:['Հայերեն','Ռուսերեն','Անգլերեն','Այլ']},
  {q:'Նախընտրո՞ւմ ես իրական պատմություններ, թե՞ հորինված։',o:['Իրական դեպքերի վրա հիմնված','Ամբողջությամբ հորինված','Երկուսն էլ']},
  {q:'Ո՞ր ժամանակաշրջանի կամ աշխարհի մասին գրքերն են քեզ հետաքրքրում։',o:['Ժամանակակից աշխարհ','Անցյալ և պատմական ժամանակաշրջաններ','Ապագա և տեխնոլոգիական աշխարհներ','Ֆանտաստիկ և հորինված աշխարհներ','Կարևոր չէ']},
  {q:'Որքա՞ն երկար գիրք ես նախընտրում։',o:['Մինչև 200 էջ','200–350 էջ','350 էջից ավելի','Կարևոր չէ']},
  {q:'Որքա՞ն բարդ գիրք կցանկանայիր կարդալ։',o:['Թեթև և հեշտ ընթերցվող','Միջին բարդության','Խորիմաստ և վերլուծություն պահանջող','Կարևոր չէ, եթե գիրքն արժե կարդալ']},
  {q:'Ո՞ր թեմաներն ու ժանրերն են քեզ հետաքրքրում։',o:['Մարդկային հոգեբանություն','Կյանքի իմաստ և գոյություն','Ընկերություն և հավատարմություն','Սեր և հարաբերություններ','Հասարակություն և անարդարություն','Ինքնաճանաչում և ինքնազարգացում','Գաղտնիքներ և դավադրություններ','Մարդու մութ կողմերը','Ապագա և տեխնոլոգիաներ','Ազատություն և ընտրություն',
    'Դետեկտիվ և արկածային','Հոգեբանական','Ֆանտաստիկա','Գիտաֆանտաստիկա','Փիլիսոփայական','Սիրավեպ','Դրամա','Արկածային-լարված','Պատմական','Այլ']},
  {q:'Ինչպիսի՞ գլխավոր հերոս ես նախընտրում։',o:['Խելացի և վերլուծող','Խորհրդավոր և փակ','Ապստամբ և ազատամիտ','Սովորական մարդ՝ անսովոր պատմությամբ','Հերոս, որը պայքարում է ինքն իր դեմ','Ինձ համար կարևոր չէ, եթե կերպարը հետաքրքիր է']},
  {q:'Ի՞նչն է քեզ ամենաշատը գրավում գրքերում։',o:['Խորը կերպարները','Հոգեբանական վերլուծությունները','Փիլիսոփայական գաղափարները','Անսպասելի ավարտը','Կյանքի մասին կարևոր դասերը','Հեղինակի յուրահատուկ ոճը','Հետաքրքիր սյուժեն']},
  {q:'Ի՞նչ ես ուզում զգալ գիրքը կարդալիս։',o:['Լարվածություն և հետաքրքրություն','Խորը մտքեր և հարցեր','Ոգեշնչում և մոտիվացիա','Տխրություն և հուզմունք','Ուրախություն և թեթևություն','Զարմանք և անսպասելի բացահայտումներ','Ուզում եմ, որ գիրքը փոխի աշխարհայացքս']}
 ]}
};

// текст ответа на вопрос k на языке l (варианты хранятся номерами, поэтому ответ можно показать на любом языке)
function answerFor(ans, k, l){
  const m = QM[k], a = ans[k], o = QZ[l].q[k].o;
  if(m.t === 'text') return a.text.trim() || '—';
  if(!a.sel.length) return '—';
  return [...a.sel].sort((x,y)=>x-y).map(i => m.other && i === o.length-1 && a.other.trim() ? `${o[i]}: ${a.other.trim()}` : o[i]).join(', ');
}

/* ================= ОТВЕТЫ ЗАЯВКИ ДЛЯ ПОКАЗА (с восстановлением старых записей) =================
   Новые заявки хранят готовый текст (answers) и номера вариантов (raw). Старые или тестовые записи могли сохранить
   вместо текста «вариант 1», «option 2», «2», «q3_o1» и т. п. — такие значения переводятся обратно в полный текст по словарю QZ. */
const LANGS = Object.keys(QZ);
const PLACEHOLDER = /^(?:(?:вариант|варианта|option|opt|choice|տարբերակ)\s*[#№_-]?\s*|(?:q\s*\d+\s*[_.:-]\s*)?(?:o|opt|option)?\s*[_-]?)(\d{1,2})$/i;
// номер варианта (с нуля) по значению: число — уже индекс; строка — полный текст варианта на любом языке либо подпись «вариант N» (с единицы)
function optIndex(v, k){
  if(typeof v === 'number') return Number.isInteger(v) && v >= 0 ? v : -1;
  const s = String(v ?? '').trim(); if(!s) return -1;
  const low = s.toLowerCase();
  for(const l of LANGS){ const i = (QZ[l].q[k].o || []).findIndex(x=>x.toLowerCase() === low); if(i >= 0) return i; }
  const m = s.match(PLACEHOLDER);
  return m ? +m[1] - 1 : -1;
}
const optCount = k => (QZ.ru.q[k].o || []).length;
// разбирает «сырой» ответ на вопрос k любого старого формата в {sel, text, other}
function rawAnswer(r, k){
  if(r == null) return null;
  if(typeof r !== 'object' || Array.isArray(r)) r = Array.isArray(r) ? {sel:r} : (QM[k].t === 'text' ? {text:r} : {sel:[r]});
  const list = Array.isArray(r.sel) ? r.sel : r.sel != null ? [r.sel] : Array.isArray(r.selected) ? r.selected : r.value != null ? [r.value] : [];
  const sel = [...new Set(list.map(v=>optIndex(v, k)).filter(i=>i >= 0 && i < optCount(k)))];
  const text = r.text ?? (QM[k].t === 'text' ? r.value : '') ?? '';
  return {sel, text:String(text), other:String(r.other ?? r.otherText ?? '')};
}
// ответ k → список строк полного текста на языке l (для «одного варианта» — одна строка)
function answerItems(a, k, l){
  const m = QM[k], o = QZ[l].q[k].o;
  if(m.t === 'text') return a.text.trim() ? [a.text.trim()] : [];
  return [...a.sel].sort((x,y)=>x-y).map(i => m.other && i === o.length-1 && a.other.trim() ? `${o[i]}: ${a.other.trim()}` : o[i]);
}
// сохранённый текст → список строк; подписи-заглушки заменяются полным текстом варианта
function fixSavedText(s, k, l){
  const t = String(s ?? '').trim(), o = QZ[l].q[k].o;
  if(!t || t === '—') return [];
  const parts = o ? t.split(/\s*[,;]\s*/) : [];
  if(!parts.some(p=>PLACEHOLDER.test(p))) return [t];
  return parts.map(p=>{ const i = PLACEHOLDER.test(p) ? optIndex(p, k) : -1; return i >= 0 && i < o.length ? o[i] : p; });
}
// 14 ответов заявки на языке l: [{n, q, a, items}] — q всегда полный текст вопроса из словаря
function orderAnswers(order, l){
  l = QZ[l] ? l : 'ru';
  const saved = order.answers && !Array.isArray(order.answers) ? Object.values(order.answers) : order.answers || [];
  const savedRu = order.answersRu || [];
  const raws = Array.isArray(order.raw) ? order.raw : order.raw && typeof order.raw === 'object' ? QM.map((_,k)=>order.raw[k+1] ?? order.raw['q'+(k+1)]) : [];
  return QM.map((_,k)=>{
    const n = k + 1, q = QZ[l].q[k].q;
    const a = rawAnswer(raws[k], k);
    if(a && (a.sel.length || a.text.trim() || !saved.length)) { const items = answerItems(a, k, l); return {n, q, a: items.join(', ') || '—', items}; }
    // нет номеров вариантов — берём сохранённый текст на нужном языке и чиним подписи-заглушки
    const src = (l === 'ru' && order.lang !== 'ru' ? savedRu : l === order.lang ? saved : []).find(x=>x && +x.n === n)
             || (saved.find(x=>x && +x.n === n) || saved[k]);
    const raw = src && typeof src === 'object' ? src.a ?? src.answer ?? src.value : src;
    const items = fixSavedText(Array.isArray(raw) ? raw.join(', ') : raw, k, l);
    return {n, q, a: items.join(', ') || '—', items};
  });
}
// показывать ли переключатель «Как ответил / Перевод · RU»
const canTranslate = order => order.lang !== 'ru' && !!(order.answersRu || order.raw);

/* ================= ЗАЯВКИ ================= */
// Заявка — обычный JSON-объект. Все 14 ответов сохраняются готовым текстом на языке клиента (answers)
// и в переводе на русский (answersRu), плюс «сырые» номера вариантов (raw) — на случай пересчёта.
const STATUSES = [['new','Новая'],['pick','Подбор книги'],['box','Сборка бокса'],['sent','Отправлено']];
const TIER_RU = {std:'Стандарт', prem:'Премиум'};
const ADDON_RU = {glass:'Стакан', candle:'Свеча'};
function loadOrders(){ try{ const a = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]'); return Array.isArray(a) ? a : []; }catch(_){ return []; } }
function storeOrders(list){
  try{ localStorage.setItem(ORDERS_KEY, JSON.stringify(list)); return true; }
  catch(err){ console.warn('Chaptera: не удалось сохранить заявки', err); return false; }
}
function updateOrder(id, fn){ const list = loadOrders(), o = list.find(x=>x.id === id); if(o){ fn(o); storeOrders(list); } return o; }
function newOrderId(){
  const d = new Date(), p = n => String(n).padStart(2,'0'), have = new Set(loadOrders().map(o=>o.id));
  const rnd = () => (window.crypto && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.random()*4294967296 >>> 0).toString(36).toUpperCase().padStart(5,'0').slice(-5);
  let id; do id = `CH-${String(d.getFullYear()).slice(2)}${p(d.getMonth()+1)}${p(d.getDate())}-${rnd()}`; while(have.has(id));
  return id;
}
function buildOrder(src){
  const inLang = l => QM.map((_,k)=>({n:k+1, q:QZ[l].q[k].q, a:answerFor(src.ans, k, l)}));
  const contact = {}; ['first','last','email','phone','zip','about'].forEach(k=>{ contact[k] = String(src.ct[k] || '').trim(); });
  return {
    id: newOrderId(), createdAt: new Date().toISOString(), lang: src.lang, source: src.source || 'site', status: 'new', sync: 'local',
    tier: src.tier, price: PRICE[src.tier],
    premium: src.tier === 'prem' ? {addon: src.addon, addonName: ADDON_RU[src.addon] || src.addon, card: String(src.card || '').trim()} : null,
    contact,
    answers: inLang(src.lang),
    answersRu: src.lang === 'ru' ? null : inLang('ru'),
    raw: src.ans.map(a=>({sel:[...a.sel], text:a.text, other:a.other}))
  };
}
// запрос к серверу заявок. text/plain — «простой» запрос без CORS-предзапроса, его принимает Google Apps Script
async function serverCall(body){
  if(!ORDER_ENDPOINT) throw new Error('Сервер заявок не подключён');
  const r = await fetch(ORDER_ENDPOINT, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(body)});
  if(!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  if(!j || !j.ok) throw new Error(j && j.error || 'Ошибка сервера');
  return j;
}
/* ТОЧКА РАСШИРЕНИЯ: отправка заявки наружу. Вызывается сразу после сохранения в localStorage.
   Сейчас — Google Таблица через Apps Script (адрес в ORDER_ENDPOINT). Чтобы перейти на другой сервис, замените тело функции:
   • свой API или Supabase Edge Function: fetch(URL, {method:'POST', body:JSON.stringify(orderData)});
   • Supabase напрямую: return supabase.from('orders').insert(orderData);
   • Telegram-бот: токен бота нельзя хранить в коде сайта (его увидит любой) — отправляйте через свой сервер или функцию,
     которая уже вызывает api.telegram.org/bot<TOKEN>/sendMessage. */
async function saveOrderToBackend(orderData){
  if(!ORDER_ENDPOINT) return {skipped:true};
  await serverCall({action:'create', order:orderData});
  return {ok:true};
}
function addOrder(order){
  const list = loadOrders(); list.push(order); storeOrders(list);
  Promise.resolve().then(()=>saveOrderToBackend(order)).then(
    res => { if(res && res.ok) updateOrder(order.id, o=>{ o.sync = 'sent'; }); },
    err => { console.warn('Chaptera: заявка не отправлена на сервер', err); updateOrder(order.id, o=>{ o.sync = 'error'; }); });
  return order;
}

window.Chaptera = Object.freeze({ORDERS_KEY, hasBackend: !!ORDER_ENDPOINT, QM, QZ, PRICE, STATUSES, TIER_RU, ADDON_RU,
  answerFor, orderAnswers, canTranslate, loadOrders, storeOrders, updateOrder, buildOrder, addOrder, saveOrderToBackend, serverCall});
})();
