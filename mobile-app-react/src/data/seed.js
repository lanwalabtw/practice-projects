export const CATEGORIES = ['Учёба', 'Работа', 'Спорт', 'Личное'];

export const INITIAL_TASKS = [
  {
    id: 't1',
    title: 'Защитить практические проекты',
    category: 'Учёба',
    priority: 'high',
    time: '10:00',
    done: false,
    note: 'Показать сайт StudioKiss, видеохостинг, REST API и игру.',
  },
  {
    id: 't2',
    title: 'Проверить адаптивность вёрстки на 375px',
    category: 'Работа',
    priority: 'medium',
    time: '12:30',
    done: true,
    note: 'Убедиться, что меню и формы удобны на смартфоне.',
  },
  {
    id: 't3',
    title: 'Вечерняя пробежка 5 км',
    category: 'Спорт',
    priority: 'medium',
    time: '18:30',
    done: false,
    note: 'Лёгкий темп в парке, не забыть воду.',
  },
  {
    id: 't4',
    title: 'Повторить SQL JOIN и индексы',
    category: 'Учёба',
    priority: 'low',
    time: '16:00',
    done: true,
    note: 'На примере базы «КомфортОтдых».',
  },
  {
    id: 't5',
    title: 'Купить продукты на неделю',
    category: 'Личное',
    priority: 'low',
    time: '20:00',
    done: false,
    note: 'Овощи, крупы, фрукты, зелёный чай.',
  },
];

export const INITIAL_HABITS = [
  { id: 'h1', title: 'Выпить 2 литра воды', icon: '💧', streak: 6, week: [true, true, true, true, true, true, false] },
  { id: 'h2', title: 'Утренняя зарядка 15 мин', icon: '🏃', streak: 4, week: [true, false, true, true, true, true, false] },
  { id: 'h3', title: 'Чтение книги 30 мин', icon: '📚', streak: 9, week: [true, true, true, true, true, true, true] },
  { id: 'h4', title: 'Практика React 1 час', icon: '💻', streak: 5, week: [true, true, false, true, true, true, true] },
  { id: 'h5', title: 'Прогулка на свежем воздухе', icon: '🌿', streak: 3, week: [false, true, true, false, true, true, false] },
];

export const WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
