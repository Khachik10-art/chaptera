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
// Свой сервер Chaptera (папка server/) сам отдаёт config.js: адрес API и включённые способы оплаты.
// Когда сайт работает без сервера, config.js пустой — тогда заявки идут по ORDER_ENDPOINT, как раньше.
const CONFIG = (typeof window !== 'undefined' && window.CHAPTERA_CONFIG) || {};
const API = typeof CONFIG.api === 'string' ? CONFIG.api : '';
const MODE = API ? 'server' : ORDER_ENDPOINT ? 'sheet' : 'local';
const PAYMENTS = Array.isArray(CONFIG.payments) ? CONFIG.payments : [];   // 'card' | 'idram'

/* ================= РЕКВИЗИТЫ ПРОДАВЦА =================
   Банк проверяет, что на сайте видны продавец, контакты и условия. Заполните поля так же, как в договоре с банком:
   они появятся в подвале сайта и на странице «Условия» (legal.html). Пустое поле на сайте не показывается. */
const COMPANY = {
  name: '',          // ИП / ООО, например: «ИП Хачик Хачатрян» или «ООО Чаптера»
  tin: '',           // ՀՎՀՀ (ИНН)
  address: '',       // юридический адрес
  phone: '',         // +374 …
  email: '',         // почта для покупателей
  hours: '',         // часы работы, например: Пн–Пт 10:00–19:00
  deliveryArea: '',  // куда доставляете, например: по всей Армении
  deliveryCost: '',  // стоимость доставки, например: бесплатно / входит в цену
  deliveryDays: '',  // срок доставки, например: 3–7 рабочих дней
  refundDays: ''     // срок возврата денег на карту, например: до 10 рабочих дней
};

/* ================= БЛОК «СВЯЗАТЬСЯ С НАМИ» НА САЙТЕ =================
   Меняйте только текст в кавычках. Пустая строка '' — пункт на сайте не показывается. */
const CONTACTS = {
  phone: '+374 93 424 146',
  email: 'chapterashop@gmail.com'   // Gmail сервиса, который видят клиенты
};
const SOCIAL_LINKS = {   // временные адреса — замените на настоящие профили
  instagram: 'https://instagram.com/chaptera',
  facebook:  'https://facebook.com/chaptera',
  tiktok:    'https://tiktok.com/@chaptera'
};

/* ================= ОПРОС: 15 вопросов (HY / EN / RU) ================= */
// t: text | one | multi; req — обязательный (сейчас обязательны все 15); other — последний вариант «Другое» с полем
const QM = [
  {t:'text',req:1}, {t:'one',req:1}, {t:'one',req:1}, {t:'text',req:1}, {t:'text',req:1},
  {t:'one',req:1,other:1}, {t:'one',req:1}, {t:'multi',req:1}, {t:'one',req:1}, {t:'one',req:1},
  {t:'multi',req:1,other:1}, {t:'multi',req:1,other:1}, {t:'one',req:1}, {t:'multi',req:1}, {t:'multi',req:1}
];
const PRICE = {std:'18 500 ֏', prem:'35 000 ֏'};
const QZ = {
ru:{ ui:{step:'Вопрос {n} из {t}',checkout:'Оформление заказа',back:'Назад',next:'Далее',submit:'Подтвердить заказ',close:'Закрыть',
  one:'Выберите один вариант',multi:'Можно выбрать несколько вариантов',optional:'Ответьте своими словами — так подбор будет точнее',textPh:'Ваш ответ…',otherPh:'Уточните свой вариант…',
  req:'Пожалуйста, выберите хотя бы один вариант.',textReq:'Пожалуйста, напишите ответ.',otherReq:'Уточните свой вариант в поле «Другое».',addonReq:'Выберите стакан или свечу.',optShort:'необязательно',
  ctReq:'Заполните обязательные поля.',phoneBad:'Проверьте номер телефона.',zipBad:'Проверьте почтовый индекс.',
  emailBad:'Проверьте адрес почты: он должен выглядеть как name@domain.com.',emailSpace:'В адресе почты не должно быть пробелов.',
  emailLocal:'Часть адреса до «@» слишком длинная или содержит недопустимые символы.',emailDomain:'Проверьте часть адреса после «@»: домен указан неверно.',
  emailGmail:'В адресе Gmail до «@» должно быть от 6 до 30 символов: латинские буквы, цифры и точки.',
  emailFake:'Этот адрес похож на ненастоящий. Укажите почту, которой вы пользуетесь: по ней мы свяжемся с вами по заказу.',
  emailTypo:'Проверьте адрес почты — возможно, опечатка в домене. Вы имели в виду {s}?',emailNoMx:'Домен {d} не принимает почту. Проверьте адрес или укажите другую почту.',emailChecking:'Проверяем адрес почты…',
  getCode:'Получить код',vfTitle:'Подтвердите email',vfBtn:'Подтвердить',vfLead:'Мы отправили 6-значный код на {e}. Введите его ниже — так мы убедимся, что письма о заказе дойдут до вас.',vfLeadErr:'Чтобы подтвердить заказ, мы отправим 6-значный код на {e}.',vfSending:'Отправляем код на {e}…',vfCodeL:'Код из письма',vfResend:'Отправить код ещё раз',vfWait:'Отправить ещё раз можно через {s} с',vfSent:'Новый код отправлен на {e}',vfSpam:'Письма нет? Проверьте папки «Спам» и «Промоакции». Ошиблись в адресе — нажмите «Назад».',vfEmpty:'Введите 6 цифр из письма',vfWrong:'Код не подходит. Осталось попыток: {n}',vfLocked:'Слишком много неверных попыток — запросите новый код.',vfExpired:'Срок действия кода истёк — запросите новый.',vfNoCode:'Код ещё не отправлен. Нажмите «Отправить код ещё раз».',vfTooMany:'Достигнут предел отправки кодов. Попробуйте чуть позже.',mailNet:'Не удалось отправить письмо: нет связи с интернетом или почтовый сервис не ответил. Проверьте подключение и отправьте код ещё раз.',mailSvc:'Почтовый сервис временно не принял письмо. Отправьте код ещё раз чуть позже.',mailLimit:'Слишком много писем за короткое время. Подождите немного и отправьте код ещё раз.',confirmNo:'Номер подтверждения',cfSending:'Отправляем подтверждение заказа на {e}…',cfSent:'Подтверждение заказа отправлено на {e}.',cfFail:'Заказ принят, но письмо-подтверждение не отправилось.',cfRetry:'Отправить письмо ещё раз',mailName:'Имя',mailBox:'Бокс',mailPay:'Оплата',mailComment:'Комментарий',mailPayManual:'по согласованию с Chaptera после подтверждения заказа',mailPayOnline:'картой или Idram на странице заказа',mailMessage:'Здравствуйте, {name}!\n\nБлагодарим вас за доверие к Chaptera. Ваш заказ принят в работу: мы уже вчитываемся в ваши ответы, чтобы выбрать книгу, которая будто написана для вас, отыскать именно её и бережно собрать ваш бокс.\n\nКогда всё будет готово к отправке, мы непременно свяжемся с вами.\n\nС теплом,\nChaptera — книги, подобранные лично для вас',
  pmTitle:'Ваше дополнение',pmLead:'Выберите, что положить в Премиум-ящик рядом с книгой, и при желании напишите текст для персональной открытки.',
  ctTitle:'Контактные данные',ctLead:'Куда доставить книгу, подобранную втайне.',first:'Имя',last:'Фамилия',email:'Электронная почта',phone:'Телефон',zip:'Почтовый индекс',about:'Дополнительная информация о себе',
  smTitle:'Сводка заказа',tariff:'Тариф',answers:'Ответы на опрос',addon:'Дополнение',card:'Текст открытки',contacts:'Контакты',orderNo:'Номер заявки',
  note:'Заказ принят в работу. Мы свяжемся с вами по почте или телефону, чтобы согласовать оплату и доставку. Сводку можно скопировать на память.',copy:'Копировать сводку',copied:'Сводка скопирована',copyFail:'Не удалось скопировать — выделите текст вручную',
  payTitle:'Оплата',payLead:'Заявка принята. Оплатите заказ — и мы начнём подбирать для вас книгу.',payCard:'Оплатить картой',payIdram:'Оплатить через Idram',
  paySecure:'Оплата проходит на защищённой странице банка: данные карты не попадают на наш сайт.',payDemo:'Тестовый режим: деньги не списываются.',
  agree:'Я принимаю {terms} и {privacy}',agreeTerms:'условия публичной оферты',agreePrivacy:'политику конфиденциальности',agreeReq:'Подтвердите согласие с условиями оферты.',
  sending:'Отправляем заявку…',sendFail:'Не удалось отправить заявку. Проверьте интернет и попробуйте ещё раз.',retry:'Повторить',
  payGo:'Переходим на страницу оплаты…',payFail:'Не удалось начать оплату. Попробуйте ещё раз.',noPay:'Заявка принята. Мы свяжемся с вами, чтобы подтвердить заказ и оплату.'},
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
  {q:'Какие темы тебе интересны?',o:['Человеческая психология','Смысл жизни и существование','Дружба и верность','Любовь и отношения','Общество и несправедливость','Самопознание и саморазвитие','Тайны и заговоры','Тёмные стороны человека','Будущее и технологии','Свобода и выбор','Другое']},
  {q:'Какие жанры ты любишь больше всего?',o:['Детектив и приключения','Психологический','Фэнтези','Научная фантастика','Философский','Романтический','Драма','Приключенческий','Саморазвитие и психология','Исторический','Другое']},
  {q:'Какого главного героя ты предпочитаешь?',o:['Умного и аналитичного','Загадочного и закрытого','Бунтарского и свободомыслящего','Обычного человека с необычной историей','Героя, который борется сам с собой','Для меня неважно, если персонаж интересный']},
  {q:'Что сильнее всего привлекает тебя в книгах?',o:['Глубокие персонажи','Психологический анализ','Философские идеи','Неожиданная развязка','Важные уроки о жизни','Уникальный стиль автора','Увлекательный сюжет']},
  {q:'Что ты хочешь чувствовать во время чтения книги?',o:['Напряжение и интерес','Глубокие мысли и вопросы','Вдохновение и мотивацию','Грусть и волнение','Радость и лёгкость','Удивление и неожиданные открытия','Хочу, чтобы книга изменила моё мировоззрение']}
 ]},
en:{ ui:{step:'Question {n} of {t}',checkout:'Checkout',back:'Back',next:'Next',submit:'Confirm order',close:'Close',
  one:'Choose one option',multi:'You can choose several options',optional:'Answer in your own words — it makes the selection more precise',textPh:'Your answer…',otherPh:'Tell us more…',
  req:'Please choose at least one option.',textReq:'Please write your answer.',otherReq:'Please describe your option in the “Other” field.',addonReq:'Please choose a glass or a candle.',optShort:'optional',
  ctReq:'Please fill in the required fields.',phoneBad:'Please check your phone number.',zipBad:'Please check your postal code.',
  emailBad:'Please check your email: it should look like name@domain.com.',emailSpace:'An email address cannot contain spaces.',
  emailLocal:'The part before “@” is too long or contains characters that are not allowed.',emailDomain:'Please check the part after “@”: the domain is not valid.',
  emailGmail:'A Gmail address needs 6 to 30 characters before “@”: Latin letters, digits and dots.',
  emailFake:'This address does not look real. Please enter an email you actually use: we will contact you there about your order.',
  emailTypo:'Please check your email — there may be a typo in the domain. Did you mean {s}?',emailNoMx:'The domain {d} does not accept email. Please check the address or use another one.',emailChecking:'Checking your email address…',
  getCode:'Get the code',vfTitle:'Confirm your email',vfBtn:'Verify',vfLead:'We sent a 6-digit code to {e}. Enter it below so we can be sure order emails will reach you.',vfLeadErr:'To confirm your order, we will send a 6-digit code to {e}.',vfSending:'Sending the code to {e}…',vfCodeL:'Code from the email',vfResend:'Resend the code',vfWait:'You can resend in {s} s',vfSent:'A new code has been sent to {e}',vfSpam:'No email? Check your Spam and Promotions folders. Typo in the address? Press “Back”.',vfEmpty:'Enter the 6 digits from the email',vfWrong:'That code doesn’t match. Attempts left: {n}',vfLocked:'Too many wrong attempts — please request a new code.',vfExpired:'The code has expired — please request a new one.',vfNoCode:'The code hasn’t been sent yet. Press “Resend the code”.',vfTooMany:'The limit for sending codes has been reached. Please try again a little later.',mailNet:'We couldn’t send the email: there is no internet connection or the mail service didn’t respond. Check your connection and resend the code.',mailSvc:'The mail service didn’t accept the email right now. Please resend the code a little later.',mailLimit:'Too many emails in a short time. Please wait a moment and resend the code.',confirmNo:'Confirmation number',cfSending:'Sending the order confirmation to {e}…',cfSent:'The order confirmation has been sent to {e}.',cfFail:'Your order is accepted, but the confirmation email wasn’t sent.',cfRetry:'Send the email again',mailName:'Name',mailBox:'Box',mailPay:'Payment',mailComment:'Comment',mailPayManual:'arranged with Chaptera once the order is confirmed',mailPayOnline:'by card or Idram on the order page',mailMessage:'Hello, {name}!\n\nThank you for placing your trust in Chaptera. Your order has been accepted and is now in our hands: we are reading through your answers to choose a book that feels as if it were written for you, track down that very copy, and assemble your box with care.\n\nWe will be in touch as soon as everything is ready to ship.\n\nWarmly,\nChaptera — books chosen just for you',
  pmTitle:'Your extra',pmLead:'Choose what goes into the Premium box next to the book and, if you like, write the text for your personal card.',
  ctTitle:'Contact details',ctLead:'Where should we deliver the book chosen for you in secret?',first:'First name',last:'Last name',email:'Email',phone:'Phone',zip:'Postal code',about:'Anything else about yourself',
  smTitle:'Order summary',tariff:'Plan',answers:'Questionnaire answers',addon:'Extra',card:'Card text',contacts:'Contacts',orderNo:'Order number',
  note:'Your order has been accepted. We will contact you by email or phone to arrange payment and delivery. You can copy the summary for your records.',copy:'Copy summary',copied:'Summary copied',copyFail:'Could not copy — please select the text manually',
  payTitle:'Payment',payLead:'Your order has been received. Pay for it and we will start choosing your book.',payCard:'Pay by card',payIdram:'Pay with Idram',
  paySecure:'Payment takes place on the bank’s secure page: your card details never reach our website.',payDemo:'Test mode: no money is charged.',
  agree:'I accept the {terms} and the {privacy}',agreeTerms:'public offer terms',agreePrivacy:'privacy policy',agreeReq:'Please confirm that you accept the offer terms.',
  sending:'Sending your order…',sendFail:'Could not send your order. Check your connection and try again.',retry:'Try again',
  payGo:'Opening the payment page…',payFail:'Could not start the payment. Please try again.',noPay:'Your order has been received. We will contact you to confirm the order and payment.'},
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
  {q:'What themes interest you?',o:['Human psychology','Meaning of life and existence','Friendship and loyalty','Love and relationships','Society and injustice','Self-discovery and self-development','Secrets and conspiracies','Dark sides of human nature','Future and technologies','Freedom and choice','Other']},
  {q:'What genres do you like the most?',o:['Detective and adventure','Psychological','Fantasy','Science fiction','Philosophical','Romance','Drama','Adventure','Self-development and psychology','Historical','Other']},
  {q:'What kind of main protagonist do you prefer?',o:['Smart and analytical','Mysterious and reserved','Rebellious and free-spirited','An ordinary person with an unusual story','A hero fighting against themselves',"Doesn't matter to me as long as the character is interesting"]},
  {q:'What attracts you most in books?',o:['Deep characters','Psychological analysis','Philosophical ideas','An unexpected ending','Important life lessons',"The author's unique style",'An engaging plot']},
  {q:'What do you want to feel while reading the book?',o:['Tension and intrigue','Deep thoughts and questions','Inspiration and motivation','Sadness and emotion','Joy and lightness','Surprise and unexpected revelations','I want the book to change my worldview']}
 ]},
hy:{ ui:{step:'Հարց {n}՝ {t}-ից',checkout:'Պատվերի ձևակերպում',back:'Հետ',next:'Առաջ',submit:'Հաստատել պատվերը',close:'Փակել',
  one:'Ընտրեք մեկ տարբերակ',multi:'Կարող եք ընտրել մի քանի տարբերակ',optional:'Պատասխանեք ձեր բառերով․ այդպես ընտրությունն ավելի ճշգրիտ կլինի',textPh:'Ձեր պատասխանը…',otherPh:'Նշեք ձեր տարբերակը…',
  req:'Խնդրում ենք ընտրել առնվազն մեկ տարբերակ։',textReq:'Խնդրում ենք գրել ձեր պատասխանը։',otherReq:'«Այլ» դաշտում նշեք ձեր տարբերակը։',addonReq:'Ընտրեք բաժակ կամ մոմ։',optShort:'ոչ պարտադիր',
  ctReq:'Լրացրեք պարտադիր դաշտերը։',phoneBad:'Ստուգեք հեռախոսահամարը։',zipBad:'Ստուգեք փոստային ինդեքսը։',
  emailBad:'Ստուգեք էլ. փոստի հասցեն․ այն պետք է ունենա name@domain.com տեսքը։',emailSpace:'Էլ. փոստի հասցեում բացատներ չպետք է լինեն։',
  emailLocal:'«@»-ից առաջ մասը չափազանց երկար է կամ պարունակում է անթույլատրելի նշաններ։',emailDomain:'Ստուգեք «@»-ից հետո մասը․ դոմենը սխալ է նշված։',
  emailGmail:'Gmail հասցեում «@»-ից առաջ պետք է լինի 6-ից 30 նշան՝ լատինատառ, թվեր և կետեր։',
  emailFake:'Այս հասցեն իրական չի թվում։ Նշեք այն էլ. փոստը, որից օգտվում եք․ դրանով կկապվենք ձեզ հետ պատվերի հարցով։',
  emailTypo:'Ստուգեք էլ. փոստի հասցեն․ հնարավոր է՝ դոմենում վրիպակ կա։ Գուցե նկատի ունեիք {s}։',emailNoMx:'{d} դոմենը նամակներ չի ընդունում։ Ստուգեք հասցեն կամ նշեք այլ էլ. փոստ։',emailChecking:'Ստուգում ենք էլ. փոստի հասցեն…',
  getCode:'Ստանալ կոդը',vfTitle:'Հաստատեք էլ. փոստը',vfBtn:'Հաստատել',vfLead:'Մենք 6-նիշանոց կոդ ուղարկեցինք {e} հասցեին։ Մուտքագրեք այն ստորև, որպեսզի համոզվենք, որ պատվերի նամակները կհասնեն ձեզ։',vfLeadErr:'Պատվերը հաստատելու համար մենք 6-նիշանոց կոդ կուղարկենք {e} հասցեին։',vfSending:'Ուղարկում ենք կոդը {e} հասցեին…',vfCodeL:'Նամակի կոդը',vfResend:'Կրկին ուղարկել կոդը',vfWait:'Կրկին ուղարկել կարող եք {s} վ հետո',vfSent:'Նոր կոդն ուղարկվեց {e} հասցեին',vfSpam:'Նամակ չկա՞։ Ստուգեք «Սպամ» և «Գովազդ» թղթապանակները։ Հասցեն սխալ է՝ սեղմեք «Հետ»։',vfEmpty:'Մուտքագրեք նամակի 6 թվանշանը',vfWrong:'Կոդը չի համապատասխանում։ Մնացած փորձեր՝ {n}',vfLocked:'Չափազանց շատ սխալ փորձեր․ խնդրեք նոր կոդ։',vfExpired:'Կոդի ժամկետը լրացել է․ խնդրեք նորը։',vfNoCode:'Կոդը դեռ ուղարկված չէ։ Սեղմեք «Կրկին ուղարկել կոդը»։',vfTooMany:'Կոդերի ուղարկման սահմանը սպառված է։ Փորձեք մի փոքր ուշ։',mailNet:'Չհաջողվեց ուղարկել նամակը․ ինտերնետ կապ չկա կամ փոստային ծառայությունը չպատասխանեց։ Ստուգեք կապը և կրկին ուղարկեք կոդը։',mailSvc:'Փոստային ծառայությունը ժամանակավորապես չընդունեց նամակը։ Կրկին ուղարկեք կոդը մի փոքր ուշ։',mailLimit:'Չափազանց շատ նամակներ կարճ ժամանակում։ Մի փոքր սպասեք և կրկին ուղարկեք կոդը։',confirmNo:'Հաստատման համար',cfSending:'Ուղարկում ենք պատվերի հաստատումը {e} հասցեին…',cfSent:'Պատվերի հաստատումն ուղարկվեց {e} հասցեին։',cfFail:'Պատվերն ընդունված է, բայց հաստատման նամակը չուղարկվեց։',cfRetry:'Կրկին ուղարկել նամակը',mailName:'Անուն',mailBox:'Բոքս',mailPay:'Վճարում',mailComment:'Մեկնաբանություն',mailPayManual:'Chaptera-ի հետ համաձայնեցմամբ՝ պատվերը հաստատելուց հետո',mailPayOnline:'քարտով կամ Idram-ով՝ պատվերի էջում',mailMessage:'Բարև ձեզ, {name}։\n\nՇնորհակալ ենք Chaptera-ին վստահելու համար։ Ձեր պատվերն ընդունված է և արդեն աշխատանքի մեջ է․ մենք ուշադիր կարդում ենք ձեր պատասխանները, որպեսզի ընտրենք այն գիրքը, որը կարծես հենց ձեզ համար է գրված, գտնենք հենց այն և խնամքով հավաքենք ձեր բոքսը։\n\nԵրբ ամեն ինչ պատրաստ լինի առաքման, անպայման կկապվենք ձեզ հետ։\n\nՋերմորեն՝\nChaptera — ձեզ համար ընտրված գրքեր',
  pmTitle:'Ձեր հավելումը',pmLead:'Ընտրեք, թե ինչ դնենք Պրեմիում արկղում գրքի կողքին, և ցանկության դեպքում գրեք անձնական բացիկի տեքստը։',
  ctTitle:'Կոնտակտային տվյալներ',ctLead:'Ուր առաքենք գաղտնի ընտրված գիրքը։',first:'Անուն',last:'Ազգանուն',email:'Էլ. փոստ',phone:'Հեռախոս',zip:'Փոստային ինդեքս',about:'Լրացուցիչ տեղեկություն ձեր մասին',
  smTitle:'Պատվերի ամփոփում',tariff:'Սակագին',answers:'Հարցման պատասխաններ',addon:'Հավելում',card:'Բացիկի տեքստ',contacts:'Կոնտակտներ',orderNo:'Հայտի համար',
  note:'Պատվերն ընդունված է։ Մենք կկապվենք ձեզ հետ էլ. փոստով կամ հեռախոսով՝ վճարումն ու առաքումը համաձայնեցնելու համար։ Ամփոփումը կարող եք պատճենել հիշողության համար։',copy:'Պատճենել ամփոփումը',copied:'Ամփոփումը պատճենված է',copyFail:'Չհաջողվեց պատճենել, ընտրեք տեքստը ձեռքով',
  payTitle:'Վճարում',payLead:'Հայտն ընդունված է։ Վճարեք պատվերը, և մենք կսկսենք ձեզ համար գիրք ընտրել։',payCard:'Վճարել քարտով',payIdram:'Վճարել Idram-ով',
  paySecure:'Վճարումը կատարվում է բանկի պաշտպանված էջում․ քարտի տվյալները մեր կայք չեն հասնում։',payDemo:'Թեստային ռեժիմ․ գումար չի գանձվում։',
  agree:'Ընդունում եմ {terms} և {privacy}',agreeTerms:'հրապարակային օֆերտայի պայմանները',agreePrivacy:'գաղտնիության քաղաքականությունը',agreeReq:'Հաստատեք, որ ընդունում եք օֆերտայի պայմանները։',
  sending:'Ուղարկում ենք հայտը…',sendFail:'Չհաջողվեց ուղարկել հայտը։ Ստուգեք ինտերնետը և փորձեք կրկին։',retry:'Կրկնել',
  payGo:'Անցնում ենք վճարման էջ…',payFail:'Չհաջողվեց սկսել վճարումը։ Փորձեք կրկին։',noPay:'Հայտն ընդունված է։ Մենք կկապվենք ձեզ հետ՝ պատվերը և վճարումը հաստատելու համար։'},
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
  {q:'Ո՞ր թեմաներն են քեզ հետաքրքրում։',o:['Մարդկային հոգեբանություն','Կյանքի իմաստ և գոյություն','Ընկերություն և հավատարմություն','Սեր և հարաբերություններ','Հասարակություն և անարդարություն','Ինքնաճանաչում և ինքնազարգացում','Գաղտնիքներ և դավադրություններ','Մարդու մութ կողմերը','Ապագա և տեխնոլոգիաներ','Ազատություն և ընտրություն','Այլ']},
  {q:'Ո՞ր ժանրերն ես ամենաշատը սիրում։',o:['Դետեկտիվ և արկածային','Հոգեբանական','Ֆանտաստիկա','Գիտաֆանտաստիկա','Փիլիսոփայական','Սիրավեպ','Դրամա','Արկածային','Ինքնազարգացում և հոգեբանություն','Պատմական','Այլ']},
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
// сохранённый текст → список строк; подписи-заглушки заменяются полным текстом варианта (o — список вариантов вопроса)
function fixSavedText(s, k, l, o){
  const t = String(s ?? '').trim();
  o = o || QZ[l].q[k].o;
  if(!t || t === '—') return [];
  const parts = o ? t.split(/\s*[,;]\s*/) : [];
  if(!parts.some(p=>PLACEHOLDER.test(p))) return [t];
  return parts.map(p=>{ const m = p.match(PLACEHOLDER), i = m ? +m[1] - 1 : -1; return i >= 0 && i < o.length ? o[i] : p; });
}

/* ---------- старые заявки: 14 вопросов, где №11 был «Какие темы и жанры тебе интересны?» ----------
   Тогда у №11 было 20 вариантов: 10 тем, 9 жанров и «Другое». Теперь темы — №11, жанры — отдельный №12, а №12–14 стали №13–15.
   Старые ответы раскладываются по новым вопросам; жанр «Триллер», которого больше нет в списке, показывается как есть. */
const OLD_GENRES = {
  ru:['Детектив и приключения','Психологический роман','Фэнтези','Научная фантастика','Философский роман','Романтический роман','Драма','Триллер','Исторический роман'],
  en:['Detective & adventure','Psychological fiction','Fantasy','Science fiction','Philosophical fiction','Romance','Drama','Thriller','Historical fiction'],
  hy:['Դետեկտիվ և արկածային','Հոգեբանական','Ֆանտաստիկա','Գիտաֆանտաստիկա','Փիլիսոփայական','Սիրավեպ','Դրամա','Արկածային-լարված','Պատմական']
};
const OLD_GENRE_TO_NEW = [0, 1, 2, 3, 4, 5, 6, -1, 9];   // -1 — «Триллер»
const OLD_THRILLER = 7;
const OLD_COUNT = 14, T_Q = 10, G_Q = 11;               // номера вопросов тем и жанров (с нуля)
const oldQ11 = l => [...QZ[l].q[T_Q].o.slice(0, 10), ...OLD_GENRES[l], QZ[l].q[T_Q].o[10]];
const isGenreText = t => { const s = t.toLowerCase().trim(); return LANGS.some(l => OLD_GENRES[l].concat(QZ[l].q[G_Q].o.slice(0, -1)).some(x => x.toLowerCase() === s)); };
// номера вариантов старого №11 → {themes, genres, thriller}
function splitOldQ11(r){
  if(r == null) return null;
  if(typeof r !== 'object' || Array.isArray(r)) r = {sel: Array.isArray(r) ? r : [r]};
  const list = Array.isArray(r.sel) ? r.sel : r.sel != null ? [r.sel] : Array.isArray(r.selected) ? r.selected : r.value != null ? [r.value] : [];
  const idx = list.map(v=>{
    if(typeof v === 'number') return v;
    const s = String(v ?? '').trim().toLowerCase();
    for(const l of LANGS){ const i = oldQ11(l).findIndex(x=>x.toLowerCase() === s); if(i >= 0) return i; }
    const m = s.match(PLACEHOLDER); return m ? +m[1] - 1 : -1;
  }).filter(i=>Number.isInteger(i) && i >= 0 && i < 20);
  const other = String(r.other ?? r.otherText ?? '');
  const themes = {sel: [...new Set(idx.filter(i=>i < 10).concat(idx.includes(19) ? [10] : []))], text:'', other};
  const genres = {sel: [...new Set(idx.filter(i=>i >= 10 && i < 19 && OLD_GENRE_TO_NEW[i-10] >= 0).map(i=>OLD_GENRE_TO_NEW[i-10]))], text:'', other:''};
  return {themes, genres, thriller: idx.includes(10 + OLD_THRILLER)};
}
// заявка сохранена старым опросом из 14 вопросов?
function isOldOrder(order, saved){
  const r = order.raw;
  if(Array.isArray(r)) return r.length === OLD_COUNT;
  if(r && typeof r === 'object') return !(15 in r) && !('q15' in r) && (OLD_COUNT in r || ('q' + OLD_COUNT) in r);
  return saved.length === OLD_COUNT && !saved.some(x=>x && +x.n === 15);
}

// 15 ответов заявки на языке l: [{n, q, a, items}] — q всегда полный текст вопроса из словаря
function orderAnswers(order, l){
  l = QZ[l] ? l : 'ru';
  const saved = order.answers && !Array.isArray(order.answers) ? Object.values(order.answers) : order.answers || [];
  const savedRu = order.answersRu || [];
  let raws = Array.isArray(order.raw) ? order.raw : order.raw && typeof order.raw === 'object' ? QM.map((_,k)=>order.raw[k+1] ?? order.raw['q'+(k+1)]) : [];
  const old = isOldOrder(order, saved);
  let thriller = false;
  if(old && raws.length){
    const sp = splitOldQ11(raws[T_Q]);
    thriller = !!(sp && sp.thriller);
    raws = [...raws.slice(0, T_Q), sp && sp.themes, sp && (sp.genres.sel.length || thriller ? sp.genres : {sel:[], text:'', other:''}), ...raws.slice(T_Q + 1)];
  }
  // сохранённый текст ответа на вопрос n (в нумерации той заявки) на нужном языке
  const savedText = n => {
    const src = (l === 'ru' && order.lang !== 'ru' ? savedRu : l === order.lang ? saved : []).find(x=>x && +x.n === n)
             || (saved.find(x=>x && +x.n === n) || saved[n - 1]);
    const raw = src && typeof src === 'object' ? src.a ?? src.answer ?? src.value : src;
    return Array.isArray(raw) ? raw.join(', ') : raw;
  };
  return QM.map((_,k)=>{
    const n = k + 1, q = QZ[l].q[k].q;
    const a = rawAnswer(raws[k], k);
    if(a && (a.sel.length || a.text.trim() || !saved.length || (old && thriller && k === G_Q))) {
      const items = answerItems(a, k, l);
      if(old && thriller && k === G_Q) items.push(OLD_GENRES[l][OLD_THRILLER]);
      return {n, q, a: items.join(', ') || '—', items};
    }
    // нет номеров вариантов — берём сохранённый текст на нужном языке и чиним подписи-заглушки
    let items;
    if(old && (k === T_Q || k === G_Q)){
      const parts = fixSavedText(savedText(T_Q + 1), T_Q, l, oldQ11(l)).flatMap(t=>t.split(/\s*,\s*/)).filter(Boolean);
      items = parts.filter(t=>isGenreText(t) === (k === G_Q));
    } else items = fixSavedText(savedText(old && k > G_Q ? k : n), k, l);
    return {n, q, a: items.join(', ') || '—', items};
  });
}
// показывать ли переключатель «Как ответил / Перевод · RU»
const canTranslate = order => order.lang !== 'ru' && !!(order.answersRu || order.raw);
// 15 ответов заявки как номера вариантов + свои тексты — для подбора книг (chaptera-picks.js).
// Работает и для старых записей без raw: варианты восстанавливаются по сохранённому тексту на любом языке.
function orderRaw(order){
  const list = orderAnswers(order, QZ[order && order.lang] ? order.lang : 'ru');
  return QM.map((m,k)=>{
    const items = (list[k] && list[k].items) || [];
    if(m.t === 'text') return {sel:[], text:items.join(' '), other:''};
    const n = optCount(k), sel = [], others = [];
    const one = t => {
      let i = optIndex(t, k);
      if(i < 0 && m.other){ const p = t.indexOf(':'); if(p > 0 && optIndex(t.slice(0, p), k) === n - 1){ i = n - 1; others.push(t.slice(p + 1).trim()); } }
      if(i >= 0 && i < n && !sel.includes(i)) sel.push(i);
      return i >= 0;
    };
    items.forEach(t=>{
      if(one(t)) return;
      // сохранённый текст «А, Б, В»: в самих вариантах бывают запятые, поэтому части склеиваются, пока не совпадут с вариантом
      let buf = '';
      t.split(/\s*,\s*/).forEach(part=>{ buf = buf ? buf + ', ' + part : part; if(optIndex(buf, k) >= 0 && one(buf)) buf = ''; });
      if(buf && m.other) one(buf);
    });
    return {sel, text:'', other:others.join(', ')};
  });
}

/* ================= ПРОВЕРКА EMAIL =================
   Что можно проверить без своего сервера, и что нельзя:
   • МОЖНО: формат адреса, длину частей, запрещённые символы, правила крупных почтовых сервисов (у Gmail имя — 6–30 знаков),
     явные заглушки (asdf@, qweqwe@, test@…) и одноразовые ящики, опечатки в популярных доменах (gmial.com → gmail.com),
     и есть ли у домена почтовые серверы (MX-записи) — запросом к Google Public DNS (уходит только домен, не весь адрес).
   • НЕЛЬЗЯ: узнать из браузера, существует ли конкретный ящик внутри Gmail или Mail.ru. Почтовые сервисы этого не сообщают,
     а проверка «на лету» через SMTP из браузера невозможна. 100% гарантию даёт только письмо с кодом подтверждения (см. ТОЧКА OTP ниже).
   checkEmail — мгновенная проверка (её же повторяет сервер), checkEmailDomain — проверка MX, асинхронная. */
const EMAIL_KNOWN = ['gmail.com','googlemail.com','yahoo.com','hotmail.com','outlook.com','live.com','msn.com','icloud.com','me.com','aol.com',
  'proton.me','protonmail.com','mail.ru','bk.ru','list.ru','inbox.ru','internet.ru','yandex.ru','yandex.com','ya.ru','rambler.ru','mail.am','yahoo.co.uk','gmx.com','gmx.net'];
// настоящие домены, похожие на популярные: их не считаем опечаткой
const EMAIL_REAL_LOOKALIKE = ['ymail.com','mail.com','email.com','gmx.de','live.ru','yahoo.fr','yahoo.de','rocketmail.com','aim.com','web.de'];
// частые опечатки → правильный домен
const EMAIL_TYPOS = {
  'gmial.com':'gmail.com','gamil.com':'gmail.com','gmai.com':'gmail.com','gmal.com':'gmail.com','gmil.com':'gmail.com','gmaill.com':'gmail.com','gnail.com':'gmail.com',
  'gmail.co':'gmail.com','gmail.con':'gmail.com','gmail.cm':'gmail.com','gmail.om':'gmail.com','gmail.cmo':'gmail.com','gmail.ocm':'gmail.com','gmail.ru':'gmail.com','gmail.am':'gmail.com',
  'gmali.com':'gmail.com','gmaul.com':'gmail.com','gmsil.com':'gmail.com','g-mail.com':'gmail.com','gimail.com':'gmail.com',
  'yaho.com':'yahoo.com','yahooo.com':'yahoo.com','yhoo.com':'yahoo.com','yahoo.con':'yahoo.com','yahho.com':'yahoo.com','tahoo.com':'yahoo.com',
  'hotmal.com':'hotmail.com','hotmial.com':'hotmail.com','hotmai.com':'hotmail.com','hotmail.con':'hotmail.com','hotmail.co':'hotmail.com','hotnail.com':'hotmail.com','hotmil.com':'hotmail.com',
  'outlok.com':'outlook.com','outloo.com':'outlook.com','outlook.con':'outlook.com','oulook.com':'outlook.com',
  'iclod.com':'icloud.com','icloud.con':'icloud.com','iclould.com':'icloud.com','icoud.com':'icloud.com',
  'mail.r':'mail.ru','mai.ru':'mail.ru','mail.ry':'mail.ru','mail.tu':'mail.ru','maill.ru':'mail.ru','mial.ru':'mail.ru',
  'yandex.r':'yandex.ru','yandx.ru':'yandex.ru','yanex.ru':'yandex.ru','yandeks.ru':'yandex.ru','yndex.ru':'yandex.ru','yandex.ry':'yandex.ru',
  'rambler.r':'rambler.ru','ramblr.ru':'rambler.ru','rambller.ru':'rambler.ru'
};
// домены, которые не годятся для связи с покупателем: зарезервированные и одноразовые ящики
const EMAIL_BAD_DOMAINS = ['example.com','example.org','example.net','test.com','test.ru','localhost','invalid','mailinator.com','yopmail.com','guerrillamail.com',
  '10minutemail.com','tempmail.com','temp-mail.org','trashmail.com','sharklasers.com','dispostable.com','fakeinbox.com','getnada.com','maildrop.cc'];
// имена-заглушки (сравниваются целиком, без точек и без «+…»)
const EMAIL_FAKE_NAMES = ['test','tests','testtest','test123','tester','example','sample','fake','fakemail','asdf','asdfg','asdfgh','asdfasdf','qwerty','qwert','qwe',
  'qweqwe','zxcv','zxcvbn','user','username','email','mail','noemail','nomail','none','null','abc','abcd','abcdef','abc123','123456','12345678','111111','aaaaaa','xxx','xxxxxx','no','noreply'];
const KEY_ROWS = ['qwertyuiop','asdfghjkl','zxcvbnm','1234567890','abcdefghijklmnopqrstuvwxyz'];
// расстояние Левенштейна (для доменов до ~20 символов)
function editDistance(a, b){
  const d = Array.from({length:a.length+1}, (_,i)=>[i]);
  for(let j=1;j<=b.length;j++) d[0][j] = j;
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++)
    d[i][j] = Math.min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[a.length][b.length];
}
// «бессмысленное» имя: заглушка, клавиатурная дорожка (asdf, qwerty), повтор куска (qweqwe, aaaa, abab)
function looksFake(local){
  const base = local.toLowerCase().split('+')[0].replace(/[._-]/g, '');
  if(!base) return true;
  // «qwerty123», «test2024» — заглушка с цифрами в конце проверяется так же, как без них
  return [base, base.replace(/\d+$/, '')].filter(Boolean).some(b =>
    EMAIL_FAKE_NAMES.includes(b) || /^(.{1,3})\1+$/.test(b) ||
    (b.length >= 4 && KEY_ROWS.some(r => r.includes(b) || [...r].reverse().join('').includes(b))));
}
// мгновенная проверка: {ok:true} или {ok:false, code, suggest?}; code — ключ сообщения в QZ[язык].ui
function checkEmail(raw){
  const e = String(raw ?? '').trim();
  if(!e) return {ok:false, code:'ctReq'};
  if(/\s/.test(e)) return {ok:false, code:'emailSpace'};
  if(e.length > 254) return {ok:false, code:'emailBad'};
  const at = e.lastIndexOf('@');
  if(at < 1 || at === e.length - 1 || e.indexOf('@') !== at) return {ok:false, code:'emailBad'};
  const local = e.slice(0, at), domain = e.slice(at + 1).toLowerCase();
  // имя: латиница, цифры и . _ % + - ; без точки в начале/конце и двух точек подряд; не длиннее 64 (RFC 5321)
  if(local.length > 64 || !/^[A-Za-z0-9._%+-]+$/.test(local) || /^\.|\.$|\.\./.test(local)) return {ok:false, code:'emailLocal'};
  // домен: части из латиницы/цифр/дефиса (не с краю), зона — минимум 2 буквы (или punycode xn--), всего не длиннее 253
  const labels = domain.split('.');
  if(domain.length > 253 || labels.length < 2 || labels.some(p => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p))
     || !/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(labels[labels.length - 1])) return {ok:false, code:'emailDomain'};
  // опечатка в популярном домене
  const fix = EMAIL_TYPOS[domain] || (!EMAIL_KNOWN.includes(domain) && !EMAIL_REAL_LOOKALIKE.includes(domain) && domain.length >= 8
    ? EMAIL_KNOWN.find(k => k.length >= 8 && editDistance(k, domain) === 1) : null);
  if(fix) return {ok:false, code:'emailTypo', suggest:`${local}@${fix}`};
  if(EMAIL_BAD_DOMAINS.includes(domain) || labels[labels.length - 1] === 'test' || labels[labels.length - 1] === 'example') return {ok:false, code:'emailFake'};
  // правила Gmail: имя 6–30 знаков, только буквы, цифры и точки (часть после «+» — псевдоним, она не считается)
  if(domain === 'gmail.com' || domain === 'googlemail.com'){
    const name = local.split('+')[0];
    if(!/^[A-Za-z0-9.]+$/.test(name) || name.replace(/\./g, '').length < 6 || name.replace(/\./g, '').length > 30) return {ok:false, code:'emailGmail'};
  }
  if(looksFake(local)) return {ok:false, code:'emailFake'};
  return {ok:true, domain};
}
// есть ли у домена почтовые серверы. Ответ: 'ok' | 'no_mx' (домена нет или почту он не принимает) | 'unknown' (не удалось проверить)
// При 'unknown' (нет интернета, таймаут, DNS-сервис недоступен) заказ НЕ блокируется, чтобы не терять настоящих покупателей.
const MX_CACHE = new Map();
async function checkEmailDomain(domain, timeoutMs){
  domain = String(domain || '').toLowerCase();
  if(MX_CACHE.has(domain)) return MX_CACHE.get(domain);
  if(typeof fetch !== 'function') return 'unknown';
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(()=>ctl && ctl.abort(), timeoutMs || 4000);
  let res = 'unknown';
  try{
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`, {signal: ctl && ctl.signal, headers:{Accept:'application/dns-json'}, cache:'no-store'});
    if(r.ok){
      const j = await r.json();
      const mx = (j.Answer || []).filter(a => a.type === 15).map(a => String(a.data || '').trim());
      if(j.Status === 3) res = 'no_mx';                                   // NXDOMAIN: такого домена нет
      else if(j.Status === 0) res = mx.some(d => !/^0\s+\.?$/.test(d)) ? 'ok' : 'no_mx';   // «0 .» — явный отказ принимать почту (null MX)
    }
  }catch(_){ /* таймаут или сеть — остаётся 'unknown' */ }
  clearTimeout(timer);
  if(res !== 'unknown') MX_CACHE.set(domain, res);
  return res;
}
/* ================= ПИСЬМА: код подтверждения и подтверждение заказа (EmailJS) =================
   НАСТРОЙКИ EMAILJS — боевые. Public Key публичный по замыслу EmailJS (он и так виден в коде страницы);
   секретного Private Key здесь нет и быть не должно. Переопределить можно через CHAPTERA_CONFIG.emailjs в config.js.
   В кабинете EmailJS (Account → Security) стоит разрешить отправку только с домена сайта и включить лимит частоты.
   demoMode: true — письма не уходят, код пишется только в консоль браузера (для разработки; в интерфейсе он не показывается).
   Переменные шаблонов (имена должны совпадать с {{…}} в шаблонах EmailJS):
   • общие для обоих писем, на языке клиента: subject (поле Subject в EmailJS), lang, preheader, heading, greeting,
     message_intro, code_label, footer_note;
   • template_fslnz6y — код: to_email, code, code_note;
   • template_qf4lo2h — заказ принят: to_email, code, summary_title, order_summary, message (greeting + message_intro одним текстом).
   В самих шаблонах не должно быть постоянного текста ни на одном языке: готовая вёрстка лежит в папке email-templates. */
const EMAILJS = Object.freeze(Object.assign({
  publicKey: '4qSqf6fyZTHFFdnkv',
  serviceId: 'service_titg4pq',
  verifyTemplate: 'template_fslnz6y',
  confirmTemplate: 'template_qf4lo2h',
  demoMode: false
}, CONFIG.emailjs || {}));
const EMAILJS_API = 'https://api.emailjs.com/api/v1.0/email/send';
// 6 цифр (100000–999999) из криптографического генератора
function makeCode(){
  const a = new Uint32Array(1);
  if(typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a); else a[0] = Math.random()*4294967296 >>> 0;
  return String(100000 + a[0] % 900000);
}
// SDK @emailjs/browser подключён в index.html (CDN); инициализация — один раз, с Public Key
let emailjsReady = false;
function emailjsInit(){
  if(!emailjsReady && typeof window !== 'undefined' && window.emailjs && typeof window.emailjs.init === 'function'){
    window.emailjs.init({publicKey: EMAILJS.publicKey}); emailjsReady = true;
  }
  return emailjsReady;
}
if(typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('load', emailjsInit);
// ошибка отправки с понятной причиной: offline / timeout / network — проблемы связи; limit — слишком часто; service — сервис отказал
function mailError(kind, detail){ const e = new Error('mail:' + kind + (detail ? ' ' + detail : '')); e.kind = kind; return e; }
function classifyMailError(e){
  if(e && e.kind) return e;
  const st = e && typeof e.status === 'number' ? e.status : 0;
  if(st === 429) return mailError('limit', e.text);
  if(st >= 400) return mailError('service', st + ' ' + (e.text || ''));
  if(typeof navigator !== 'undefined' && navigator.onLine === false) return mailError('offline');
  return mailError('network', e && (e.text || e.message) || '');
}
/* Отправка письма по шаблону EmailJS. Через SDK, а если его не пустил блокировщик или CDN — тем же запросом к REST API EmailJS.
   Ждём не дольше timeoutMs; ошибка приходит с полем kind (см. classifyMailError). */
async function sendEmail(templateId, params, timeoutMs){
  if(EMAILJS.demoMode){ console.info('[Chaptera · demoMode] письмо не отправлено:', templateId, params); return {demo:true}; }
  if(typeof navigator !== 'undefined' && navigator.onLine === false) throw mailError('offline');
  const job = emailjsInit()
    ? window.emailjs.send(EMAILJS.serviceId, templateId, params)
    : fetch(EMAILJS_API, {method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({service_id:EMAILJS.serviceId, template_id:templateId, user_id:EMAILJS.publicKey, template_params:params})})
        .then(async r=>{ if(!r.ok) throw {status:r.status, text:await r.text().catch(()=>'')}; return {status:r.status}; });
  let timer = 0;
  const limit = new Promise((_, rej)=>{ timer = setTimeout(()=>rej(mailError('timeout')), timeoutMs || 15000); });
  try{ return await Promise.race([job, limit]); }
  catch(e){ throw classifyMailError(e); }
  finally{ clearTimeout(timer); }
}
/* Тема, превью и подписи писем на трёх языках. preheader стоит в шаблоне первым: его Gmail показывает в списке после темы. */
const MAIL = Object.freeze({
  ru:{
    verify:{subject:'Chaptera — Ваш код подтверждения',preheader:'Код для подтверждения почты. Действует 15 минут.',heading:'Ваш код подтверждения',greeting:'Здравствуйте!',message_intro:'Введите этот код на сайте Chaptera, чтобы подтвердить адрес почты и завершить заказ.',code_label:'Код подтверждения',code_note:'Код действует 15 минут.',footer_note:'Если вы не оформляли заказ в Chaptera, просто не обращайте внимания на это письмо.'},
    confirm:{subject:'Chaptera — Заказ подтверждён',preheader:'Благодарим за доверие! Ваш заказ уже в работе.',heading:'Заказ подтверждён',code_label:'Номер подтверждения',summary_title:'Ваш заказ',footer_note:'Вы получили это письмо, потому что оформили заказ в Chaptera.'}},
  en:{
    verify:{subject:'Chaptera — Your verification code',preheader:'Your code to confirm your email. Valid for 15 minutes.',heading:'Your verification code',greeting:'Hello!',message_intro:'Enter this code on the Chaptera website to confirm your email address and complete your order.',code_label:'Verification code',code_note:'The code is valid for 15 minutes.',footer_note:'If you did not place an order with Chaptera, you can safely ignore this email.'},
    confirm:{subject:'Chaptera — Order confirmed',preheader:'Thank you for your trust! Your order is already in our hands.',heading:'Order confirmed',code_label:'Confirmation number',summary_title:'Your order',footer_note:'You received this email because you placed an order with Chaptera.'}},
  hy:{
    verify:{subject:'Chaptera — Ձեր հաստատման կոդը',preheader:'Էլ. փոստի հաստատման կոդ։ Գործում է 15 րոպե։',heading:'Ձեր հաստատման կոդը',greeting:'Բարև ձեզ։',message_intro:'Մուտքագրեք այս կոդը Chaptera-ի կայքում՝ էլ. փոստի հասցեն հաստատելու և պատվերն ավարտելու համար։',code_label:'Հաստատման կոդ',code_note:'Կոդը գործում է 15 րոպե։',footer_note:'Եթե դուք Chaptera-ում պատվեր չեք ձևակերպել, պարզապես անտեսեք այս նամակը։'},
    confirm:{subject:'Chaptera — Պատվերը հաստատված է',preheader:'Շնորհակալ ենք վստահության համար։ Ձեր պատվերն արդեն աշխատանքի մեջ է։',heading:'Պատվերը հաստատված է',code_label:'Հաստատման համար',summary_title:'Ձեր պատվերը',footer_note:'Դուք ստացել եք այս նամակը, քանի որ պատվեր եք ձևակերպել Chaptera-ում։'}}
});
// язык клиента: если он не передан или неизвестен — английский
const DEFAULT_LANG = 'en';
const mailLang = l => ['ru','en','hy'].includes(l) ? l : DEFAULT_LANG;
const MAIL_NAMES = {ru:{std:'Стандарт',prem:'Премиум',glass:'Стакан',candle:'Свеча'}, en:{std:'Standard',prem:'Premium',glass:'Glass',candle:'Candle'}, hy:{std:'Ստանդարտ',prem:'Պրեմիում',glass:'Բաժակ',candle:'Մոմ'}};
// письмо с 6-значным кодом подтверждения email; l — язык, выбранный на сайте
const sendVerifyCode = (email, code, l) => sendEmail(EMAILJS.verifyTemplate, Object.assign({to_email:email, code, lang:mailLang(l)}, MAIL[mailLang(l)].verify));
// сводка заказа для письма — обычный текст на языке клиента (в шаблоне стоит выводить с переносами строк)
// names — названия на языке клиента из словаря страницы: {tier:'Стандарт', addon:'Свеча'}
function orderSummaryText(o, l, names){
  names = names || {};
  l = mailLang(l);
  const U = QZ[l].ui, N = MAIL_NAMES[l], c = o.contact || {};
  const rows = [
    [U.orderNo, o.id],
    [U.mailName, `${c.first || ''} ${c.last || ''}`.trim()],
    ['Email', c.email],
    [U.phone, c.phone],
    [U.zip, c.zip],
    [U.mailBox, `${names.tier || N[o.tier] || o.tier} — ${o.price}`]
  ];
  if(o.premium){ rows.push([U.addon, names.addon || N[o.premium.addon] || o.premium.addon]); if(o.premium.card) rows.push([U.card, o.premium.card]); }
  rows.push([U.mailPay, o.payLabel || (MODE === 'server' && PAYMENTS.length ? U.mailPayOnline : U.mailPayManual)]);
  rows.push([U.mailComment, c.about || '—']);
  return rows.map(([k, v])=>`${k}: ${v || '—'}`).join('\n');
}
// письмо «заказ принят»: тот же 6-значный код — номер подтверждения заказа
function sendOrderConfirmation(o, l, names){
  l = mailLang(l);
  const U = QZ[l].ui, c = o.contact || {};
  const withName = s => s.replace('{name}', () => c.first || '');   // функция: знаки $ в имени вставляются как есть
  const cut = U.mailMessage.indexOf('\n\n');                         // первая строка — приветствие, дальше сам текст
  return sendEmail(EMAILJS.confirmTemplate, Object.assign({
    to_email: c.email,
    code: o.confirmCode,
    lang: mailLang(l),
    greeting: withName(U.mailMessage.slice(0, cut)),
    message_intro: U.mailMessage.slice(cut + 2),
    message: withName(U.mailMessage),
    order_summary: orderSummaryText(o, l, names)
  }, MAIL[mailLang(l)].confirm));
}

/* ТОЧКА OTP: полное подтверждение владения ящиком.
   Когда понадобится 100% уверенность, что адрес принадлежит покупателю: сервер (папка server/) генерирует 6-значный код,
   отправляет его письмом через сервис рассылки (SendGrid, Mailgun, Postmark, Amazon SES или SMTP банка/хостинга),
   а форма показывает поле «Код из письма» перед отправкой заявки. Подключать здесь: после успешного checkEmailDomain
   в index.html (функция checkContacts) вызвать api('/email/code', …) и дождаться ввода кода. Ключ сервиса рассылки — только на сервере.
   СЕЙЧАС код отправляется через EmailJS прямо из браузера (блок выше): это надёжно отсекает опечатки и чужие адреса,
   но код создаётся на странице, поэтому технически подкованный посетитель может увидеть его в инструментах разработчика.
   Для полной гарантии перенесите создание и проверку кода на сервер. */

/* ================= ЗАЯВКИ ================= */
// Заявка — обычный JSON-объект. Все 15 ответов сохраняются готовым текстом на языке клиента (answers)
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
  const lang = mailLang(src.lang);
  const inLang = l => QM.map((_,k)=>({n:k+1, q:QZ[l].q[k].q, a:answerFor(src.ans, k, l)}));
  const contact = {}; ['first','last','email','phone','zip','about'].forEach(k=>{ contact[k] = String(src.ct[k] || '').trim(); });   // адреса нет: доставка по индексу
  return {
    id: newOrderId(), createdAt: new Date().toISOString(), lang, source: src.source || 'site', status: 'new', sync: 'local',
    tier: src.tier, price: PRICE[src.tier],
    premium: src.tier === 'prem' ? {addon: src.addon, addonName: ADDON_RU[src.addon] || src.addon, card: String(src.card || '').trim()} : null,
    contact,
    // 6-значный код, которым клиент подтвердил email; он же — номер подтверждения заказа в письме
    confirmCode: src.confirmCode ? String(src.confirmCode) : '',
    answers: inLang(lang),
    answersRu: lang === 'ru' ? null : inLang('ru'),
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

/* ================= СВОЙ СЕРВЕР: заявки и оплата (папка server/) ================= */
// цена в драмах — сервер считает сумму сам по тарифу, цене из браузера он не доверяет
const AMOUNT = {std:18500, prem:35000};
const PAY_STATUS = {unpaid:'Не оплачено', pending:'Ожидает оплаты', paid:'Оплачено', failed:'Оплата не прошла', refunded:'Возврат'};
const PAY_METHOD = {card:'Карта', idram:'Idram', manual:'Вручную'};
const LAST_PAY_KEY = 'chaptera:lastpay';
async function api(path, opts){
  opts = opts || {};
  const body = opts.body === undefined ? undefined : JSON.stringify(opts.body);
  const r = await fetch(API + path, {method: opts.method || (body ? 'POST' : 'GET'), credentials:'same-origin', cache:'no-store',
    headers: body ? {'Content-Type':'application/json', 'X-Chaptera':'1'} : {'X-Chaptera':'1'}, body});
  let j = null; try{ j = await r.json(); }catch(_){}
  if(!r.ok || !j || j.ok === false){ const e = new Error(j && j.error || 'HTTP ' + r.status); e.status = r.status; e.code = j && j.error; throw e; }
  return j;
}
// клиент отправляет только свои ответы и контакты; номер заявки, цену и тексты ответов сервер собирает сам
async function createOrder(src){
  const r = await api('/orders', {body:{tier:src.tier, lang:src.lang, addon:src.addon, card:src.card, ans:src.ans, ct:src.ct, confirmCode:src.confirmCode}});
  try{ localStorage.setItem(LAST_PAY_KEY, JSON.stringify({id:r.id, token:r.token, lang:src.lang})); }catch(_){}
  return r;
}
const startPayment = (id, token, method, lang) => api(`/orders/${encodeURIComponent(id)}/pay`, {body:{token, method, lang}});
// переход на страницу банка: либо простая ссылка, либо форма (так работает Idram)
function goPay(res){
  if(res.redirect){ location.href = res.redirect; return; }
  const f = document.createElement('form'); f.method = res.form.method || 'POST'; f.action = res.form.action; f.style.display = 'none';
  Object.entries(res.form.fields).forEach(([k,v])=>{ const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); });
  document.body.appendChild(f); f.submit();
}

window.Chaptera = Object.freeze({EMAILJS, makeCode, sendEmail, sendVerifyCode, sendOrderConfirmation, orderSummaryText,ORDERS_KEY, MODE, API, PAYMENTS, DEMO: !!CONFIG.demo, COMPANY, CONTACTS, SOCIAL_LINKS, hasBackend: MODE === 'sheet', QM, QZ, PRICE, AMOUNT, STATUSES, TIER_RU, ADDON_RU,
  PAY_STATUS, PAY_METHOD, LAST_PAY_KEY, checkEmail, checkEmailDomain, answerFor, orderAnswers, orderRaw, canTranslate, loadOrders, storeOrders, updateOrder, buildOrder, addOrder,
  saveOrderToBackend, serverCall, api, createOrder, startPayment, goPay});
})();
