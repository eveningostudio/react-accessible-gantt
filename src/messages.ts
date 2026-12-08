/** Every user-facing string, so the component can be translated. Dates and numbers come from `Intl`. */
export interface GanttMessages {
  taskColumn: string;
  startColumn: string;
  endColumn: string;
  progressColumn: string;
  timelineColumn: string;
  dependsOnColumn: string;
  deadlineColumn: string;
  noTasks: string;
  noDates: string;
  milestone: string;
  today: string;
  late: string;
  /** Read in the Progress cell of a task without progress, where the chart shows a dash. */
  noProgress: string;
  /** Marks a task on the critical path, in its description and in the table view. */
  critical: string;
  /** Instructions announced when the chart receives focus. */
  keyboardHelp: string;
  /** Week label in the week zoom header, e.g. "W12". */
  week: (week: number) => string;
  /** Progress, e.g. "60% complete". `percent` is already formatted for the locale. */
  complete: (percent: string) => string;
  /** Dependencies, e.g. "after Design and Review". `names` is already a formatted list. */
  dependsOn: (names: string) => string;
  /** Deadline, e.g. "deadline 20 Mar 2026". */
  deadline: (date: string) => string;
  /** Parent group of a row in the table view, e.g. "in Website redesign". */
  inGroup: (name: string) => string;
  /** Editing instructions, added to `keyboardHelp` when tasks can be edited. */
  editHelp: string;
  /** Tooltips of the step buttons shown next to the selected bar. */
  moveEarlier: string;
  moveLater: string;
  shorten: string;
  lengthen: string;
  /** Announced after a task's dates change, e.g. "Design: 3–7 Mar 2026". `dates` is formatted. */
  datesChanged: (name: string, dates: string) => string;
}

export const messagesEn: GanttMessages = {
  taskColumn: 'Task',
  startColumn: 'Start',
  endColumn: 'End',
  progressColumn: 'Progress',
  timelineColumn: 'Timeline',
  dependsOnColumn: 'Depends on',
  deadlineColumn: 'Deadline',
  noTasks: 'No tasks',
  noDates: 'No dates',
  milestone: 'Milestone',
  today: 'Today',
  late: 'past the deadline',
  noProgress: 'No progress',
  critical: 'critical path',
  keyboardHelp:
    'Use the arrow keys to move, Right and Left to expand and collapse groups, Enter to open, Space to select.',
  week: (week) => `W${week}`,
  complete: (percent) => `${percent} complete`,
  dependsOn: (names) => `after ${names}`,
  deadline: (date) => `deadline ${date}`,
  inGroup: (name) => `in ${name}`,
  editHelp: 'Alt+Left and Alt+Right move a task by one day; with Shift they change its end date.',
  moveEarlier: 'Move earlier',
  moveLater: 'Move later',
  shorten: 'Shorten',
  lengthen: 'Lengthen',
  datesChanged: (name, dates) => `${name}: ${dates}`,
};

export const messagesIt: GanttMessages = {
  taskColumn: 'Attività',
  startColumn: 'Inizio',
  endColumn: 'Fine',
  progressColumn: 'Avanzamento',
  timelineColumn: 'Cronologia',
  dependsOnColumn: 'Dipende da',
  deadlineColumn: 'Scadenza',
  noTasks: 'Nessuna attività',
  noDates: 'Senza date',
  milestone: 'Milestone',
  today: 'Oggi',
  late: 'oltre la scadenza',
  noProgress: 'Avanzamento non indicato',
  critical: 'percorso critico',
  keyboardHelp:
    'Usa le frecce per spostarti, freccia destra e sinistra per espandere e comprimere i gruppi, Invio per aprire, Spazio per selezionare.',
  week: (week) => `S${week}`,
  complete: (percent) => `completata al ${percent}`,
  dependsOn: (names) => `dopo ${names}`,
  deadline: (date) => `scadenza ${date}`,
  inGroup: (name) => `in ${name}`,
  editHelp:
    "Alt+Sinistra e Alt+Destra spostano un'attività di un giorno; con Maiusc ne cambiano la data di fine.",
  moveEarlier: 'Anticipa',
  moveLater: 'Posticipa',
  shorten: 'Accorcia',
  lengthen: 'Allunga',
  datesChanged: (name, dates) => `${name}: ${dates}`,
};

export const messagesDe: GanttMessages = {
  taskColumn: 'Vorgang',
  startColumn: 'Beginn',
  endColumn: 'Ende',
  progressColumn: 'Fortschritt',
  timelineColumn: 'Zeitachse',
  dependsOnColumn: 'Abhängig von',
  deadlineColumn: 'Frist',
  noTasks: 'Keine Vorgänge',
  noDates: 'Keine Termine',
  milestone: 'Meilenstein',
  today: 'Heute',
  late: 'Frist überschritten',
  noProgress: 'Kein Fortschritt angegeben',
  critical: 'kritischer Pfad',
  keyboardHelp:
    'Mit den Pfeiltasten navigieren, Pfeil rechts und links zum Auf- und Zuklappen von Gruppen, Eingabetaste zum Öffnen, Leertaste zum Auswählen.',
  week: (week) => `KW ${week}`,
  complete: (percent) => `${percent} erledigt`,
  dependsOn: (names) => `nach ${names}`,
  deadline: (date) => `Frist ${date}`,
  inGroup: (name) => `in ${name}`,
  editHelp:
    'Alt+Links und Alt+Rechts verschieben eine Aufgabe um einen Tag; mit Umschalt ändern sie das Enddatum.',
  moveEarlier: 'Früher',
  moveLater: 'Später',
  shorten: 'Verkürzen',
  lengthen: 'Verlängern',
  datesChanged: (name, dates) => `${name}: ${dates}`,
};

export const messagesFr: GanttMessages = {
  taskColumn: 'Tâche',
  startColumn: 'Début',
  endColumn: 'Fin',
  progressColumn: 'Avancement',
  timelineColumn: 'Chronologie',
  dependsOnColumn: 'Dépend de',
  deadlineColumn: 'Échéance',
  noTasks: 'Aucune tâche',
  noDates: 'Sans dates',
  milestone: 'Jalon',
  today: 'Aujourd’hui',
  late: 'échéance dépassée',
  noProgress: 'Avancement non indiqué',
  critical: 'chemin critique',
  keyboardHelp:
    'Flèches pour se déplacer, flèches droite et gauche pour déplier et replier les groupes, Entrée pour ouvrir, Espace pour sélectionner.',
  week: (week) => `S${week}`,
  complete: (percent) => `${percent} terminé`,
  dependsOn: (names) => `après ${names}`,
  deadline: (date) => `échéance ${date}`,
  inGroup: (name) => `dans ${name}`,
  editHelp:
    "Alt+Gauche et Alt+Droite déplacent une tâche d'un jour ; avec Maj, ils changent sa date de fin.",
  moveEarlier: 'Avancer',
  moveLater: 'Reculer',
  shorten: 'Raccourcir',
  lengthen: 'Allonger',
  datesChanged: (name, dates) => `${name}: ${dates}`,
};

export const messagesEs: GanttMessages = {
  taskColumn: 'Tarea',
  startColumn: 'Inicio',
  endColumn: 'Fin',
  progressColumn: 'Progreso',
  timelineColumn: 'Cronología',
  dependsOnColumn: 'Depende de',
  deadlineColumn: 'Fecha límite',
  noTasks: 'No hay tareas',
  noDates: 'Sin fechas',
  milestone: 'Hito',
  today: 'Hoy',
  late: 'fecha límite superada',
  noProgress: 'Avance no indicado',
  critical: 'ruta crítica',
  keyboardHelp:
    'Usa las flechas para moverte, flecha derecha e izquierda para expandir y contraer grupos, Intro para abrir, Espacio para seleccionar.',
  week: (week) => `S${week}`,
  complete: (percent) => `${percent} completado`,
  dependsOn: (names) => `después de ${names}`,
  deadline: (date) => `fecha límite ${date}`,
  inGroup: (name) => `en ${name}`,
  editHelp:
    'Alt+Izquierda y Alt+Derecha mueven una tarea un día; con Mayús cambian su fecha de fin.',
  moveEarlier: 'Adelantar',
  moveLater: 'Retrasar',
  shorten: 'Acortar',
  lengthen: 'Alargar',
  datesChanged: (name, dates) => `${name}: ${dates}`,
};
