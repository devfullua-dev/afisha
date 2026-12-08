export const CITIES = [
  { id: 1, slug: "kyiv", name: "Київ" },
  { id: 2, slug: "lviv", name: "Львів" },
  { id: 3, slug: "odesa", name: "Одеса" },
  { id: 4, slug: "kharkiv", name: "Харків" },
  { id: 5, slug: "dnipro", name: "Дніпро" },
] as const;

export const CATEGORIES = [
  { id: 1, slug: "concerts", name: "Концерти" },
  { id: 2, slug: "theatre", name: "Театр" },
  { id: 3, slug: "exhibitions", name: "Виставки" },
  { id: 4, slug: "standup", name: "Стендап" },
  { id: 5, slug: "kids", name: "Дітям" },
  { id: 6, slug: "lectures", name: "Лекції" },
] as const;

/** Ids 1..3 are organizers, 4..13 are regular users. */
export const USERS = [
  { id: 1, name: "Антон Організаторов", role: "organizer" },
  { id: 2, name: "Ірина Івентова", role: "organizer" },
  { id: 3, name: "Студія «Північ»", role: "organizer" },
  { id: 4, name: "Аня", role: "user" },
  { id: 5, name: "Борис", role: "user" },
  { id: 6, name: "Віра", role: "user" },
  { id: 7, name: "Гліб", role: "user" },
  { id: 8, name: "Дарина", role: "user" },
  { id: 9, name: "Єгор", role: "user" },
  { id: 10, name: "Жанна", role: "user" },
  { id: 11, name: "Захар", role: "user" },
  { id: 12, name: "Ія", role: "user" },
  { id: 13, name: "Кирило", role: "user" },
] as const;

/** Local SVG covers in /public/covers: `${categorySlug}-${variant}.svg`. */
export const COVER_VARIANTS = 3;

export function coverPath(categorySlug: string, variant: number): string {
  return `/covers/${categorySlug}-${variant}.svg`;
}

export const ALL_COVERS: readonly string[] = CATEGORIES.flatMap((c) =>
  Array.from({ length: COVER_VARIANTS }, (_, i) => coverPath(c.slug, i + 1)),
);

export const TITLES: Record<(typeof CATEGORIES)[number]["slug"], readonly string[]> = {
  concerts: [
    "Джаз біля річки",
    "Органний вечір",
    "Інді-сцена: нові імена",
    "Симфонічний рок",
    "Акустика на даху",
    "Електронна ніч",
    "Хорова весна",
  ],
  theatre: [
    "Вишневий сад",
    "Ревізор. Нова редакція",
    "Імерсивна вистава «Дім»",
    "Пластичний театр «Вітер»",
    "Чайка",
    "Комедія помилок",
  ],
  exhibitions: [
    "Світло і тінь: фотографія XX століття",
    "Цифрове мистецтво",
    "Кераміка молодих авторів",
    "Архітектура майбутнього",
    "Плакат як висловлювання",
    "Текстиль і пам'ять",
  ],
  standup: [
    "Відкритий мікрофон",
    "Стендап-концерт «Без цензури»",
    "Імпровізація: вечір історій",
    "Великий сольний концерт",
    "Коміки проти глядачів",
  ],
  kids: [
    "Ляльковий театр «Колобок»",
    "Наукове шоу для дітей",
    "Майстерня юного художника",
    "Казки під зорями",
    "Робототехніка для початківців",
  ],
  lectures: [
    "Як влаштований мозок",
    "Історія одного міста",
    "Космос без формул",
    "Економіка повсякдення",
    "Сучасне мистецтво: з чого почати",
    "Типографіка і шрифти",
  ],
};

export const VENUES: Record<(typeof CITIES)[number]["slug"], readonly string[]> = {
  kyiv: ["Будинок культури «Октава»", "Арт-завод «Платформа»", "Клуб «Атлас»", "Зала «Поділ»"],
  lviv: ["Театр «Площа»", "Галерея «Ринок»", "Клуб «Липа»", "Зала «Ратуша»"],
  odesa: ["Морський вокзал, зала 2", "Клуб «Маяк»", "Галерея «Дерибас»", "Літній театр"],
  kharkiv: ["Клуб «Індустрія»", "Зала «Свобода»", "Галерея «Нагірний»", "Будинок учених"],
  dnipro: ["Клуб «Набережна»", "Центр «Менора», зала B", "Галерея «Міст»", "Зала «Дніпро»"],
};

export const DESCRIPTION_PARTS = [
  "Камерний формат: сцена зовсім поруч, звук налаштований під залу.",
  "Програма розрахована приблизно на дві години з антрактом.",
  "Перед початком — короткий вступ від організаторів.",
  "Майданчик доступний для маломобільних гостей.",
  "Можна прийти заздалегідь: бар і гардероб відкриваються за годину.",
  "Підходить для першого знайомства з жанром.",
  "Після основної частини — зустріч з учасниками та відповіді на запитання.",
  "Фото- та відеозйомка без спалаху дозволена.",
] as const;

export const COMMENT_SAMPLES = [
  "Були торік — дуже сподобалося!",
  "Чи є парковка поруч?",
  "Іду з друзями, чекаємо з нетерпінням.",
  "Підкажіть, о котрій відчиняються двері?",
  "Чудова програма, рекомендую.",
  "Чи можна з дітьми?",
] as const;
