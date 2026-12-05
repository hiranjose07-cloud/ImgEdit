import * as React from 'react';
import { SPHttpClient } from '@microsoft/sp-http';
import styles from './HomePage.module.scss';
import type { IHomePageProps } from './IHomePageProps';
const css = styles as unknown as Record<string, string>;

const learningSiteUrl = 'https://sites.ey.com/sites/MENALearningHub';
const learningApi = `${learningSiteUrl}/_api/web/lists/getByTitle('MENATAXLearnings')/items?$select=*`;

interface ISharePointRow { Id?: number; [field: string]: unknown; }
interface IListResponse<T> { value?: T[]; d?: { results?: T[] }; }
interface ILearningCourse {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  link: string;
  mode: string;
  hours: string;
  facilitator: string;
  category: string;
  serviceLine: string;
  audience: string[];
  date?: Date;
}
interface ICareerStage { name: string; courses: ILearningCourse[]; }
interface IFeaturedLearning extends ILearningCourse { name: string; }

const careerAudienceOrder = ['Associate', 'Senior Associate', 'Supervising Associate', 'Assistant Director', 'Associate Director'];

function readListItems<T>(payload: IListResponse<T>): T[] {
  return payload.value || (payload.d && payload.d.results) || [];
}

function readField(row: ISharePointRow, name: string): unknown {
  const normalize = (fieldName: string): string => fieldName.toLowerCase().replace(/_x[0-9a-f]{4}_/g, '').replace(/[^a-z0-9]/g, '');
  const target = normalize(name);
  const key = Object.keys(row).filter((fieldName) => normalize(fieldName) === target)[0];
  return key ? row[key] : undefined;
}

function readText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (!value || typeof value !== 'object') return '';
  const field = value as { Value?: unknown; value?: unknown; Url?: unknown; url?: unknown; Description?: unknown };
  return readText(field.Value || field.value || field.Url || field.url || field.Description);
}

function readChoiceValues(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(readText).filter((item) => item.length > 0);
  if (value && typeof value === 'object' && 'results' in value) {
    const results = (value as { results?: unknown }).results;
    return Array.isArray(results) ? results.map(readText).filter((item) => item.length > 0) : [];
  }
  const text = readText(value);
  return text ? [text] : [];
}

function readLink(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const field = value as { Url?: unknown; url?: unknown };
  return readText(field.Url || field.url);
}

function formatFeaturedDate(date?: Date): { month: string; day: string } {
  if (!date || isNaN(date.getTime())) return { month: 'TBC', day: '' };
  return {
    month: new Intl.DateTimeFormat('en', { month: 'short' }).format(date.getTime()),
    day: new Intl.DateTimeFormat('en', { day: '2-digit' }).format(date.getTime())
  };
}

type IconName = 'calendar' | 'compass' | 'bulb' | 'sparkles' | 'award' | 'graduation' | 'arrowUpRight' | 'arrowDown' | 'chevronLeft' | 'chevronRight' | 'pin' | 'file' | 'mail' | 'help' | 'support' | 'arrowRight';
const iconPaths: Record<IconName, React.ReactNode> = {
  calendar: <><path d="M8 2v3M16 2v3" /><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" /></>,
  compass: <><circle cx="12" cy="12" r="10" /><path d="m16.24 7.76-1.8 5.41a2 2 0 0 1-1.27 1.27l-5.41 1.8 1.8-5.41a2 2 0 0 1 1.27-1.27z" /></>,
  bulb: <><path d="M15 14c.2-1 .7-1.7 1.5-2.5A6 6 0 1 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4" /></>,
  sparkles: <><path d="M11 3a1 1 0 0 1 2 0l1 5.4a2 2 0 0 0 1.6 1.6l5.4 1a1 1 0 0 1 0 2l-5.4 1a2 2 0 0 0-1.6 1.6L13 21a1 1 0 0 1-2 0l-1-5.4a2 2 0 0 0-1.6-1.6L3 13a1 1 0 0 1 0-2l5.4-1A2 2 0 0 0 10 8.4z" /><path d="M20 2v4M22 4h-4" /><circle cx="4" cy="20" r="2" /></>,
  award: <><path d="m15.5 13 1.5 8.5a.5.5 0 0 1-.8.5l-3.6-2.7a1 1 0 0 0-1.2 0l-3.6 2.7a.5.5 0 0 1-.8-.5l1.5-8.5" /><circle cx="12" cy="8" r="6" /></>,
  graduation: <><path d="m21.4 10.9-8.6 3.9a2 2 0 0 1-1.7 0l-8.5-3.9a1 1 0 0 1 0-1.8l8.5-3.9a2 2 0 0 1 1.7 0l8.6 3.9a1 1 0 0 1 0 1.8ZM22 10v6M6 12.5V16a6 3 0 0 0 12 0v-3.5" /></>,
  arrowUpRight: <><path d="M7 7h10v10M7 17 17 7" /></>,
  arrowDown: <><path d="M12 5v14m7-7-7 7-7-7" /></>,
  chevronLeft: <path d="m15 18-6-6 6-6" />,
  chevronRight: <path d="m9 18 6-6-6-6" />,
  pin: <><path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  file: <><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.7.7l3.6 3.6A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M8 13h8M8 17h8M8 9h2" /></>,
  mail: <><path d="m22 7-9 5.7a2 2 0 0 1-2 0L2 7" /><rect x="2" y="4" width="20" height="16" rx="2" /></>,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" /></>,
  support: <><circle cx="12" cy="12" r="10" /><path d="m4.9 4.9 4.3 4.3m5.6-.1 4.3-4.3m-4.3 9.9 4.3 4.3m-9.9-4.3-4.3 4.3" /><circle cx="12" cy="12" r="4" /></>,
  arrowRight: <><path d="M5 12h14m-7-7 7 7-7 7" /></>
};

const portalItems = [
  { eyebrow: 'Learning', title: 'Calendar', icon: 'calendar' as IconName },
  { eyebrow: 'Browse', title: 'Opportunities', icon: 'compass' as IconName },
  { eyebrow: 'SuccessFactors', title: 'Learning', icon: 'bulb' as IconName },
  { eyebrow: 'Viva', title: 'Learning', icon: 'sparkles' as IconName },
  { eyebrow: 'EY', title: 'Badges', icon: 'award' as IconName },
  { eyebrow: 'EY', title: 'Degrees', icon: 'graduation' as IconName }
];

const contactItems = [
  { title: 'Mailbox', description: 'Email the learning team', icon: 'mail' as IconName },
  { title: 'FAQ', description: 'Quick answers to common questions', icon: 'help' as IconName },
  { title: 'Support Request', description: 'Raise a ticket for help', icon: 'support' as IconName }
];

function Icon(props: { name: IconName; className?: string }): React.ReactElement {
  return <svg className={props.className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{iconPaths[props.name]}</svg>;
}

function Brand(): React.ReactElement {
  return <div className={css.brand}></div>;
}

interface IHomePageState {
  activeStage: number;
  activeFeaturedPage: number;
  careerStages: ICareerStage[];
  featuredItems: IFeaturedLearning[];
  careerLoading: boolean;
  featuredLoading: boolean;
  careerError: boolean;
  featuredError: boolean;
  calendarOpen: boolean;
  calendarMonth: Date;
  selectedCalendarDate: string;
}

export default class HomePage extends React.Component<IHomePageProps, IHomePageState> {
  public constructor(props: IHomePageProps) {
    super(props);
    this.state = {
      activeStage: 0,
      activeFeaturedPage: 0,
      careerStages: [],
      featuredItems: [],
      careerLoading: true,
      featuredLoading: true,
      careerError: false,
      featuredError: false,
      calendarOpen: false,
      calendarMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      selectedCalendarDate: ''
    };
  }

  public componentDidMount(): void {
    this.loadLearnings();
  }

  private loadList = (): Promise<ISharePointRow[]> => {
    return this.props.spHttpClient.get(learningApi, SPHttpClient.configurations.v1, {
      headers: { Accept: 'application/json;odata=nometadata' }
    }).then((response) => {
      if (!response.ok) throw new Error(`SharePoint request failed: ${response.status}`);
      return response.json() as Promise<IListResponse<ISharePointRow>>;
    }).then(readListItems);
  };

  private loadLearnings = (): void => {
    this.loadList().then((rows) => {
      const learnings = rows.map((row, index): ILearningCourse => {
        const title = readText(readField(row, 'LearningTitle'));
        const rawDate = readText(readField(row, 'Date'));
        const parsedDate = rawDate ? new Date(rawDate) : undefined;
        const audienceValue = readField(row, 'Audience');
        return {
          id: String(row.Id || index),
          title,
          description: readText(readField(row, 'CourseBrief')),
          thumbnail: readLink(readField(row, 'LearningThumbnail')),
          link: readLink(readField(row, 'LearningLink')),
          mode: readText(readField(row, 'LearningMode')),
          hours: readText(readField(row, 'LearningHours')),
          facilitator: readText(readField(row, 'Facilitator')),
          category: readText(readField(row, 'Category')),
          serviceLine: readText(readField(row, 'ServiceLine')),
          audience: readChoiceValues(audienceValue),
          date: parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate : undefined
        };
      }).filter((item) => item.title);
      learnings.sort((left, right) => {
        if (!left.date) return right.date ? 1 : left.title.localeCompare(right.title);
        if (!right.date) return -1;
        return left.date.getTime() - right.date.getTime();
      });

      const careerStageMap: { [audience: string]: ICareerStage } = {};
      learnings.forEach((learning) => {
        learning.audience.forEach((audience) => {
          const matchingStage = careerAudienceOrder.filter((stage) => stage.toLowerCase() === audience.toLowerCase())[0];
          const stageName = matchingStage || audience;
          if (!careerStageMap[stageName]) careerStageMap[stageName] = { name: stageName, courses: [] };
          careerStageMap[stageName].courses.push(learning);
        });
      });
      const careerStages = Object.keys(careerStageMap).sort((left, right) => {
        const leftIndex = careerAudienceOrder.indexOf(left);
        const rightIndex = careerAudienceOrder.indexOf(right);
        if (leftIndex === -1) return rightIndex === -1 ? left.localeCompare(right) : 1;
        if (rightIndex === -1) return -1;
        return leftIndex - rightIndex;
      }).map((stage) => careerStageMap[stage]);
      const featuredItems: IFeaturedLearning[] = learnings.map((learning) => ({ ...learning, name: learning.title }));
      this.setState({
        careerStages,
        featuredItems,
        careerLoading: false,
        featuredLoading: false,
        careerError: false,
        featuredError: false,
        activeStage: 0,
        activeFeaturedPage: 0
      });
    }).catch(() => this.setState({
      careerLoading: false,
      featuredLoading: false,
      careerError: true,
      featuredError: true
    }));
  };

  private selectStage = (activeStage: number): void => this.setState({ activeStage });
  private selectFeaturedPage = (activeFeaturedPage: number): void => this.setState({ activeFeaturedPage });
  private openCalendar = (): void => {
    const datedItems = this.state.featuredItems.filter((item) => item.date);
    const nextMonth = datedItems.length
      ? new Date(datedItems[0].date!.getFullYear(), datedItems[0].date!.getMonth(), 1)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const selectedDate = datedItems.length ? this.calendarDateKey(datedItems[0].date!) : '';
    this.setState({ calendarOpen: true, calendarMonth: nextMonth, selectedCalendarDate: selectedDate });
  };
  private closeCalendar = (): void => this.setState({ calendarOpen: false, selectedCalendarDate: '' });
  private changeCalendarMonth = (offset: number): void => {
    const month = this.state.calendarMonth;
    this.setState({ calendarMonth: new Date(month.getFullYear(), month.getMonth() + offset, 1), selectedCalendarDate: '' });
  };
  private calendarDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const monthNumber = date.getMonth() + 1;
    const dayNumber = date.getDate();
    const month = monthNumber < 10 ? `0${monthNumber}` : String(monthNumber);
    const day = dayNumber < 10 ? `0${dayNumber}` : String(dayNumber);
    return `${year}-${month}-${day}`;
  };
  private selectCalendarDate = (date: string): void => this.setState({ selectedCalendarDate: date });

  public render(): React.ReactElement<IHomePageProps> {
    const activeStage = this.state.careerStages[this.state.activeStage];
    const pageSize = 4;
    const todayKey = this.calendarDateKey(new Date());
    const upcomingFeaturedItems = this.state.featuredItems.filter((item) => !item.date || this.calendarDateKey(item.date) >= todayKey);
    const pageCount = Math.ceil(upcomingFeaturedItems.length / pageSize);
    const featuredItems = upcomingFeaturedItems.slice(this.state.activeFeaturedPage * pageSize, (this.state.activeFeaturedPage + 1) * pageSize);
    const pageIndexes: number[] = [];
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) pageIndexes.push(pageIndex);
    const learningByDate: { [date: string]: IFeaturedLearning[] } = {};
    this.state.featuredItems.forEach((item) => {
      if (!item.date) return;
      const key = this.calendarDateKey(item.date);
      if (!learningByDate[key]) learningByDate[key] = [];
      learningByDate[key].push(item);
    });
    const calendarDates = Object.keys(learningByDate)
      .filter((date) => {
        const parts = date.split('-');
        return Number(parts[0]) === this.state.calendarMonth.getFullYear()
          && Number(parts[1]) === this.state.calendarMonth.getMonth() + 1;
      })
      .sort();
    const calendarMonthLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(this.state.calendarMonth.getTime());
    const selectedCalendarItems = learningByDate[this.state.selectedCalendarDate] || [];

    return (
      <main className={css.homePage}>
        <section className={css.hero} id="top">
          <div className={css.heroImage} aria-hidden="true" /><div className={css.heroShade} aria-hidden="true" /><div className={css.heroGrid} aria-hidden="true" />
          <div className={css.heroInner}>
            <header className={css.header}><a className={css.brandLink} href="#top" aria-label="MENA Learning Hub home"><Brand /></a><nav className={css.navigation} aria-label="Main navigation"><a href="#featured">Featured</a><a href="#stages">Career stages</a><a href="#contact">Contact</a></nav></header>
            <div className={css.heroCopy}><h1>MENA<br /><span>Learning Hub</span></h1><p>ELorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam.</p></div>
            <div className={css.portalArea} id="portals"><div className={css.portalGrid}>{portalItems.map((item) => {
              const isCalendar = item.title === 'Calendar';
              const cardContent = <><span className={css.portalGlow} aria-hidden="true" /><span className={css.portalContent}><span className={css.portalTop}><span className={css.portalIcon}><Icon name={item.icon} /></span><Icon name="arrowUpRight" className={css.portalArrow} /></span><span><span className={css.portalEyebrow}>{item.eyebrow}</span><span className={css.portalTitle}>{item.title}</span></span></span><span className={css.colorBar} aria-hidden="true" /></>;
              return isCalendar
                ? <button type="button" className={css.portalCard} key={`${item.eyebrow}-${item.title}`} onClick={this.openCalendar} aria-haspopup="dialog">{cardContent}</button>
                : <div className={css.portalCard} key={`${item.eyebrow}-${item.title}`}>{cardContent}</div>;
            })}</div><a className={css.exploreLink} href="#featured">Explore <Icon name="arrowDown" /></a></div>
          </div>
        </section>

        <section id="featured" className={css.featuredSection}><div className={css.sectionInner}>
          <div className={css.sectionHeader}><div className={css.sectionTitleBlock}><p className={css.eyebrow}>Don&apos;t miss out</p><h2>Featured Learning</h2><span className={css.colorBar} aria-hidden="true" /></div>{pageCount > 1 && <div className={css.carouselControls}><div className={css.pageDots} aria-label="Featured learning pages">{pageIndexes.map((index) => <button key={index} className={index === this.state.activeFeaturedPage ? css.activeDot : ''} aria-label={`Page ${index + 1}`} aria-current={index === this.state.activeFeaturedPage ? 'page' : undefined} onClick={() => this.selectFeaturedPage(index)} />)}</div><button className={css.carouselArrow} aria-label="Previous" onClick={() => this.selectFeaturedPage((this.state.activeFeaturedPage + pageCount - 1) % pageCount)}><Icon name="chevronLeft" /></button><button className={css.carouselArrow} aria-label="Next" onClick={() => this.selectFeaturedPage((this.state.activeFeaturedPage + 1) % pageCount)}><Icon name="chevronRight" /></button></div>}</div>
          {this.state.featuredLoading ? <p className={css.dataMessage}>Loading featured learning...</p> : this.state.featuredError ? <p className={css.dataMessage}>Featured learning could not be loaded.</p> : featuredItems.length ? <div className={css.featuredGrid}>{featuredItems.map((item) => {
            const dateParts = formatFeaturedDate(item.date);
            const details = [item.mode, item.hours ? `${item.hours} hours` : '', item.facilitator, item.serviceLine, item.audience.join(', ')].filter((value) => value).join(' • ');
            return <article className={css.featuredCard} key={item.id}>
              <div className={css.featuredMeta}><span className={css.dateBadge}><span>{dateParts.month}</span><strong>{dateParts.day}</strong></span>{item.category && <span className={css.category}>{item.category}</span>}</div>
              <h3>{item.name}</h3>
              {item.description && <p className={css.location}>{item.description}</p>}
              {details && <p className={css.learningMeta}>{details}</p>}
              <div className={css.registerLine}>{item.link ? <a href={item.link} target="_blank" rel="noreferrer">View learning</a> : <span>Learning details</span>}{item.link && <span className={css.registerArrow}><a href={item.link} target="_blank" rel="noreferrer" aria-label={`Open ${item.name}`}><Icon name="arrowRight" /></a></span>}</div>
            </article>;
          })}</div> : <p className={css.dataMessage}>No featured learning is available right now.</p>}
        </div></section>

        <section id="stages" className={css.stagesSection}><div className={css.stagePattern} aria-hidden="true" /><div className={css.sectionInner}>
          <div className={css.sectionTitleBlock}><p className={css.eyebrow}>Grow at every level</p><h2>Learning by Career Stage</h2><span className={css.colorBar} aria-hidden="true" /></div>
          {this.state.careerLoading ? <p className={css.stageDescription}>Loading career-stage learning...</p> : this.state.careerError ? <p className={css.stageDescription}>Career-stage learning could not be loaded.</p> : activeStage ? <><div className={css.stageTabs} role="group" aria-label="Career stage">{this.state.careerStages.map((stage, index) => <button type="button" key={stage.name} aria-pressed={this.state.activeStage === index} onClick={() => this.selectStage(index)}><span className={css.stageNumber}>{index + 1}</span>{stage.name}</button>)}</div><div className={css.courseGrid}>{activeStage.courses.map((course) => {
            const details = [course.category, course.serviceLine, course.mode, course.hours ? `${course.hours} hours` : '', course.facilitator].filter((value) => value).join(' • ');
            return <article className={css.courseCard} key={course.id}>
              <a className={css.courseLink} href={course.link || undefined} target={course.link ? '_blank' : undefined} rel={course.link ? 'noreferrer' : undefined}>
                <div className={css.courseImageWrap}>{course.thumbnail ? <img src={course.thumbnail} alt={course.title} loading="lazy" /> : <span className={css.courseImageFallback} aria-hidden="true"><Icon name="file" /></span>}<span className={css.courseIcon}><Icon name="file" /></span></div>
                <div className={css.courseContent}><h3>{course.title}</h3>{course.description && <p>{course.description}</p>}{details && <p className={css.courseMetadata}>{details}</p>}</div>
              </a>
            </article>;
          })}</div></> : <p className={css.stageDescription}>No career-stage learning is available right now.</p>}
        </div></section>

        <footer id="contact" className={css.footer}><span className={css.footerColorBar} aria-hidden="true" /><div className={css.sectionInner}>
          <div className={css.contactGrid}><div className={css.contactIntro}><p className={css.eyebrow}>We&apos;re here to help</p><h2>Contact the Learning Team</h2><p>Questions about a program, registration, or your learning record? Reach out any time.</p></div><div className={css.contactCards}>{contactItems.map((item) => <div className={css.contactCard} key={item.title}><Icon name={item.icon} className={css.contactIcon} /><span><strong>{item.title}<Icon name="arrowRight" className={css.contactArrow} /></strong><small>{item.description}</small></span></div>)}</div></div>
          <div className={css.footerBottom}><Brand /><p>© 2026 EY MENA Learning. All rights reserved.</p></div>
        </div></footer>
        {this.state.calendarOpen && <div className={css.calendarBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) this.closeCalendar(); }}>
          <section className={css.calendarPopup} role="dialog" aria-modal="true" aria-labelledby="learning-calendar-title">
            <div className={css.calendarHeader}>
              <div><p className={css.calendarEyebrow}>Learning schedule</p><h2 id="learning-calendar-title">{calendarMonthLabel}</h2></div>
              <button type="button" className={css.calendarClose} aria-label="Close calendar" onClick={this.closeCalendar}>×</button>
            </div>
            <div className={css.calendarBody}>
              <div className={css.calendarPanel}>
                <div className={css.calendarControls}>
                  <button type="button" aria-label="Previous month" onClick={() => this.changeCalendarMonth(-1)}><Icon name="chevronLeft" /></button>
                  <button type="button" aria-label="Next month" onClick={() => this.changeCalendarMonth(1)}><Icon name="chevronRight" /></button>
                </div>
                <div className={css.calendarGrid}>
                  {calendarDates.map((dateKey) => {
                    const day = new Date(`${dateKey}T12:00:00`);
                    const dayItems = learningByDate[dateKey] || [];
                    const selected = dateKey === this.state.selectedCalendarDate;
                    return <button type="button" key={dateKey} className={[css.calendarDay, selected ? css.calendarSelected : '', css.calendarMarked].join(' ')} onClick={() => this.selectCalendarDate(dateKey)} aria-label={`${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(day.getTime())}, ${dayItems.length} learning${dayItems.length > 1 ? 's' : ''}`}>
                      <span className={css.calendarDayNumber}>{new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric' }).format(day.getTime())}</span>
                      <span className={css.calendarDayLearning}>
                        {dayItems.map((item, index) => <span key={item.id} className={css.calendarDayLearningName}>
                          <span className={index === 0 ? css.calendarDotYellow : index === 1 ? css.calendarDotPink : css.calendarDotCyan} aria-hidden="true" />
                          {item.name}
                        </span>)}
                      </span>
                    </button>;
                  })}
                  {!calendarDates.length && <p className={css.calendarEmptyMonth}>No learning scheduled this month.</p>}
                </div>
              </div>
              <aside className={css.calendarDetails}>
                {selectedCalendarItems.length ? <>
                  <p className={css.calendarDetailsDate}>{new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${this.state.selectedCalendarDate}T12:00:00`).getTime())}</p>
                  <h3>{selectedCalendarItems.length} Learning{selectedCalendarItems.length > 1 ? 's' : ''}</h3>
                  <div className={css.calendarLearningList}>
                    {selectedCalendarItems.map((item) => <article key={item.id} className={css.calendarLearning}>
                      <span className={css.calendarLearningMeta}>{[item.category, item.serviceLine, item.mode, item.hours ? `${item.hours} hours` : ''].filter((value) => value).join(' • ') || 'Learning'}</span>
                      <h4>{item.name}</h4>
                      {item.link ? <a href={item.link} target="_blank" rel="noreferrer">View learning <Icon name="arrowRight" /></a> : <span>Learning details</span>}
                    </article>)}
                  </div>
                </> : <>
                  <p className={css.calendarDetailsDate}>{this.state.selectedCalendarDate ? new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(`${this.state.selectedCalendarDate}T12:00:00`).getTime()) : 'Select a date'}</p>
                  <h3>No learning scheduled</h3>
                  <p className={css.calendarEmpty}>Choose a marked date to view its learning programs.</p>
                </>}
              </aside>
            </div>
          </section>
        </div>}
      </main>
    );
  }
}
