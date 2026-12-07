export const exhibits = [
  {
    id: "august",
    title: "Серпень",
    code: "08",
    days: 31,
    theme: "Безпечна поведінка",
    color: "#83edca",
    description: "Навчальний простір для інформування про мінну небезпеку.",
  },
  {
    id: "september",
    title: "Вересень",
    code: "09",
    days: 30,
    theme: "Робота з громадами",
    color: "#9bc6ff",
    description: "Виїзний стенд, інформаційні матеріали та місце для діалогу.",
  },
  {
    id: "october",
    title: "Жовтень",
    code: "10",
    days: 31,
    theme: "Підготовка команди",
    color: "#e5c68d",
    description:
      "Підготовка нових інструкторів та початок закупівлі обладнання.",
  },
  {
    id: "november",
    title: "Листопад",
    code: "11",
    days: 30,
    theme: "Навчальні матеріали й стратегія",
    color: "#c6b2ff",
    description: "Комікси з мінної небезпеки та пріоритети розвитку напряму.",
  },
  {
    id: "december",
    title: "Грудень",
    code: "12",
    days: 31,
    theme: "Запуск освітньої студії",
    color: "#d0e49e",
    description: "Облаштування та запуск Цифрового освітнього простору.",
  },
] as const;
export const featureSpaceName = "Цифровий освітній простір";
export const features = [
  {
    id: "map",
    title: "Мапа",
    code: "",
    theme: "Мапа сесій",
    color: "#9ae6e1",
    description:
      "Інтерактивна мапа інформаційних сесій у Харківській області та дашборд для аналізу охоплення.",
  },
  {
    id: "studio",
    title: featureSpaceName,
    code: "",
    theme: featureSpaceName,
    color: "#b7b6ff",
    description:
      "Студія для запису навчальних відео, інтерв’ю з фахівцями та проведення онлайн-сесій з мінної небезпеки.",
  },
  {
    id: "vr",
    title: "VR",
    code: "",
    theme: "Навчальна VR-гра",
    color: "#ffbaa7",
    description:
      "Інструмент відділу для інтерактивних сесій з мінної небезпеки. У віртуальних сценаріях учасники розпізнають небезпеку, обирають безпечнішу поведінку та обговорюють свої рішення з інструктором.",
  },
] as const;
export const rooms = [...exhibits, ...features] as const;
export const period = "Серпень — грудень 2026";
export const gallerySlots = 3;
