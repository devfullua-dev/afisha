export const CITIES = [
  { id: 1, slug: "kyiv", name: "Киев" },
  { id: 2, slug: "lviv", name: "Львов" },
  { id: 3, slug: "odesa", name: "Одесса" },
  { id: 4, slug: "kharkiv", name: "Харьков" },
  { id: 5, slug: "dnipro", name: "Днепр" },
] as const;

export const CATEGORIES = [
  { id: 1, slug: "concerts", name: "Концерты" },
  { id: 2, slug: "theatre", name: "Театр" },
  { id: 3, slug: "exhibitions", name: "Выставки" },
  { id: 4, slug: "standup", name: "Стендап" },
  { id: 5, slug: "kids", name: "Детям" },
  { id: 6, slug: "lectures", name: "Лекции" },
] as const;

/** Ids 1..3 are organizers, 4..13 are regular users. */
export const USERS = [
  { id: 1, name: "Антон Организаторов", role: "organizer" },
  { id: 2, name: "Ирина Ивентова", role: "organizer" },
  { id: 3, name: "Студия «Полночь»", role: "organizer" },
  { id: 4, name: "Аня", role: "user" },
  { id: 5, name: "Борис", role: "user" },
  { id: 6, name: "Вера", role: "user" },
  { id: 7, name: "Глеб", role: "user" },
  { id: 8, name: "Дарина", role: "user" },
  { id: 9, name: "Егор", role: "user" },
  { id: 10, name: "Жанна", role: "user" },
  { id: 11, name: "Захар", role: "user" },
  { id: 12, name: "Ия", role: "user" },
  { id: 13, name: "Кирилл", role: "user" },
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
    "Джаз у реки",
    "Органный вечер",
    "Инди-сцена: новые имена",
    "Симфонический рок",
    "Акустика на крыше",
    "Электронная ночь",
    "Хоровая весна",
  ],
  theatre: [
    "Вишнёвый сад",
    "Ревизор. Новая редакция",
    "Иммерсивный спектакль «Дом»",
    "Пластический театр «Ветер»",
    "Чайка",
    "Комедия ошибок",
  ],
  exhibitions: [
    "Свет и тень: фотография XX века",
    "Цифровое искусство",
    "Керамика молодых авторов",
    "Архитектура будущего",
    "Плакат как высказывание",
    "Текстиль и память",
  ],
  standup: [
    "Открытый микрофон",
    "Стендап-концерт «Без цензуры»",
    "Импровизация: вечер историй",
    "Большой сольный концерт",
    "Комики против зрителей",
  ],
  kids: [
    "Кукольный театр «Колобок»",
    "Научное шоу для детей",
    "Мастерская юного художника",
    "Сказки под звёздами",
    "Робототехника для начинающих",
  ],
  lectures: [
    "Как устроен мозг",
    "История одного города",
    "Космос без формул",
    "Экономика повседневности",
    "Современное искусство: с чего начать",
    "Типографика и шрифты",
  ],
};

export const VENUES: Record<(typeof CITIES)[number]["slug"], readonly string[]> = {
  kyiv: ["Дом культуры «Октава»", "Арт-завод «Платформа»", "Клуб «Атлас»", "Зал «Подол»"],
  lviv: ["Театр «Площадь»", "Галерея «Рынок»", "Клуб «Липа»", "Зал «Ратуша»"],
  odesa: ["Морской вокзал, зал 2", "Клуб «Маяк»", "Галерея «Дерибас»", "Летний театр"],
  kharkiv: ["Клуб «Индустрия»", "Зал «Свобода»", "Галерея «Нагорный»", "Дом учёных"],
  dnipro: ["Клуб «Набережная»", "Центр «Менора», зал B", "Галерея «Мост»", "Зал «Днепр»"],
};

export const DESCRIPTION_PARTS = [
  "Камерный формат: сцена совсем рядом, звук настроен под зал.",
  "Программа рассчитана примерно на два часа с антрактом.",
  "Перед началом — короткое вступление от организаторов.",
  "Площадка доступна для маломобильных гостей.",
  "Можно прийти заранее: бар и гардероб открываются за час.",
  "Подходит для первого знакомства с жанром.",
  "После основной части — встреча с участниками и ответы на вопросы.",
  "Фото- и видеосъёмка без вспышки разрешена.",
] as const;

export const COMMENT_SAMPLES = [
  "Были в прошлом году — очень понравилось!",
  "Есть ли парковка рядом?",
  "Иду с друзьями, ждём с нетерпением.",
  "Подскажите, во сколько открываются двери?",
  "Отличная программа, рекомендую.",
  "Можно ли с детьми?",
] as const;
