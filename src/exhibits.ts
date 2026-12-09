export const months = [
  { id: "august", title: "Серпень" },
  { id: "september", title: "Вересень" },
  { id: "october", title: "Жовтень" },
  { id: "november", title: "Листопад" },
  { id: "december", title: "Грудень" },
] as const;

export const spaceName = "Цифровий освітній простір";
export const rooms = [
  {
    id: "results",
    title: "Статистика",
    theme: "Робота в цифрах",
    color: "#8ae2bf",
  },
  {
    id: "camp",
    title: "Літній табір",
    theme: "Regional Summer Camp 2026",
    color: "#f0c687",
    date: "Серпень 2026",
    description: "Участь команди в регіональному літньому таборі.",
  },
  {
    id: "map",
    title: "Дашборд",
    theme: "Дашборд і мапа сесій",
    color: "#9bdfe2",
    date: "Харківська область",
    description:
      "Показники охоплення, аудиторій і проведених сесій. На мапі можна переглянути, де працювали наші команди.",
  },
  {
    id: "safety",
    title: "Класи безпеки",
    theme: "Обладнання для класів безпеки",
    color: "#94baff",
    date: "Харківська область",
    description:
      "Передали обладнання для облаштування 14 класів безпеки у закладах освіти Харківської області.",
  },
  {
    id: "studio",
    title: spaceName,
    theme: spaceName,
    color: "#bbbcff",
    date: "Запуск · грудень 2026",
    description:
      "Студія для запису навчальних відео, інтерв’ю з фахівцями та проведення онлайн-сесій з мінної небезпеки.",
  },
  {
    id: "vr",
    title: "VR-ігри",
    theme: "Навчальні ігри у VR",
    color: "#ffbaa7",
    date: "Початок використання · 2027",
    description:
      "У віртуальних сценаріях учасники розпізнають небезпеку, обирають безпечну поведінку та обговорюють свої рішення з інструктором.",
  },
] as const;
export type RoomId = (typeof rooms)[number]["id"];
export const period = "Серпень — грудень 2026";
export const gallerySlots = 3;
