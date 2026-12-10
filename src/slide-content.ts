import type { Report, SlideContent, SlideCopy, SlideId } from "./report";
import type { Language } from "./i18n";

export const defaultSlides: Record<SlideId, SlideContent> = {
  finale: {
    uk: {
      label: "Завершення",
      title: "Дякуємо\nза увагу.",
      date: "Серпень — грудень 2026",
      description:
        "Відділ протимінної діяльності · Харківська обласна організація ТЧХУ",
      items: [],
    },
    en: {
      label: "Closing",
      title: "Thank you\nfor your attention.",
      date: "August — December 2026",
      description:
        "Mine Action Department · Ukrainian Red Cross, Kharkiv Regional Branch",
      items: [],
    },
  },
  cover: {
    uk: {
      label: "Обкладинка",
      title: "Протимінна\nдіяльність.",
      date: "Серпень — грудень 2026",
      description: "Харківська обласна організація ТЧХУ",
      items: [],
    },
    en: {
      label: "Introduction",
      title: "Mine action.\nOur work.",
      date: "August — December 2026",
      description: "Ukrainian Red Cross · Kharkiv Regional Branch",
      items: [],
    },
  },
  results: {
    uk: {
      label: "Статистика",
      title: "Робота в цифрах",
      date: "Серпень — грудень 2026",
      description: "Інформаційні сесії та охоплення громад.",
      items: [],
    },
    en: {
      label: "Results",
      title: "Our work in numbers",
      date: "August — December 2026",
      description: "Risk education sessions and community reach.",
      items: [],
    },
  },
  camp: {
    uk: {
      label: "Літній табір",
      title: "Regional Summer Camp 2026",
      date: "Серпень 2026",
      description: "Участь команди в регіональному літньому таборі.",
      items: [],
    },
    en: {
      label: "Summer camp",
      title: "Regional Summer Camp 2026",
      date: "August 2026",
      description: "Our team took part in the regional summer camp.",
      items: [],
    },
  },
  map: {
    uk: {
      label: "Дашборд",
      title: "Дашборд і мапа сесій",
      date: "Харківська область",
      description:
        "Показники охоплення, аудиторій і проведених сесій. На мапі можна переглянути, де працювали наші команди.",
      items: [],
    },
    en: {
      label: "Dashboard",
      title: "Dashboard and session map",
      date: "Kharkiv region",
      description:
        "Explore session results, audiences and reach. The map shows where our teams delivered risk education sessions.",
      items: [],
    },
  },
  safety: {
    uk: {
      label: "Класи безпеки",
      title: "Оснащуємо\nкласи безпеки",
      date: "Харківська область",
      description:
        "Передали обладнання для облаштування 14 класів безпеки у закладах освіти Харківської області.",
      figure: "14",
      items: [],
    },
    en: {
      label: "Safety classrooms",
      title: "Equipping\nsafety classrooms",
      date: "Kharkiv region",
      description:
        "We provided equipment to establish 14 safety classrooms in educational institutions across Kharkiv region.",
      figure: "14",
      items: [],
    },
  },
  studio: {
    uk: {
      label: "Освітній простір",
      title: "Цифровий\nосвітній простір",
      date: "Запуск · грудень 2026",
      description:
        "Простір для створення освітнього контенту та живого спілкування з аудиторією.",
      items: [
        "Зйомка експертних інтерв’ю",
        "Проведення інформаційних сесій онлайн",
        "Зйомка коротких освітніх роликів для соціальних мереж",
        "Онлайн-відеоподкасти із запрошеними гостями та можливістю спілкування з аудиторією наживо",
      ],
    },
    en: {
      label: "Digital Learning Space",
      title: "Digital\nLearning Space",
      date: "Launch · December 2026",
      description:
        "A space for educational content production and live interaction with audiences.",
      items: [
        "Recording expert interviews",
        "Delivering online risk education sessions",
        "Producing short educational videos for social media",
        "Live video podcasts with invited guests and real-time audience interaction",
      ],
    },
  },
  vr: {
    uk: {
      label: "VR-ігри",
      title: "Навчальні ігри\nу VR",
      date: "Початок використання · 2027",
      description:
        "У віртуальних сценаріях учасники розпізнають небезпеку, обирають безпечну поведінку та обговорюють свої рішення з інструктором.",
      items: [
        "Для підлітків, молоді й дорослих",
        "Заплановано на початок 2027 року",
      ],
    },
    en: {
      label: "VR games",
      title: "Learning\nthrough VR games",
      date: "Rollout · 2027",
      description:
        "Participants identify hazards, choose safe actions and discuss their decisions with an instructor in immersive virtual scenarios.",
      items: [
        "For adolescents, young people and adults",
        "Planned for early 2027",
      ],
    },
  },
};
export function slideCopy(
  report: Report,
  id: SlideId,
  language: Language,
): SlideCopy {
  return (report.slides?.[id] ?? defaultSlides[id])[language];
}
