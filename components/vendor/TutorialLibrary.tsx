"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Camera, Check, Clock3, Layers3,
  Package, Search, ShoppingBag, Store, Truck, X,
} from "lucide-react";
import { learningPaths, tutorialCatalog, tutorialCategories, type TutorialName } from "@/lib/vendor/tutorial-catalog";
import { matchingTutorials } from "@/lib/vendor/tutorial-navigation";
import { type TutorialProgress } from "@/lib/vendor/tutorial-progress";
import { animateTutorialElement, cancelTutorialMotion, tutorialMotion } from "@/lib/vendor/tutorial-motion";
import AcademyCourseBadge from "@/components/storefront/AcademyCourseBadge";
import { ACADEMY_STEP_KEYS, academyLessonReviews, type AcademyStatus } from "@/lib/vendor/academy-certification";
import AddProductStarterLesson from "./AddProductStarterLesson";
import GuidedProductForm from "./GuidedProductForm";
import s from "./tutorial-course.module.css";

const course = [
  { name: "add-product", title: "Add a product", description: "Create your first listing and save it as a draft.", Icon: ShoppingBag, tone: "orange" },
  { name: "store", title: "Set up your storefront", description: "Add your logo, business details and hours.", Icon: Store, tone: "sand" },
  { name: "photoStudio", title: "Improve a product photo", description: "Use Photo Studio to clean up a listing image.", Icon: Camera, tone: "plum" },
  { name: "products", title: "Manage your listings", description: "Find drafts, update stock and manage your products.", Icon: Layers3, tone: "olive" },
  { name: "orders", title: "Handle an order", description: "Check payment and get items ready for customers.", Icon: Package, tone: "blue" },
  { name: "shipping", title: "Prepare deliveries and pickups", description: "Get physical orders ready for delivery or collection.", Icon: Truck, tone: "rose" },
] as const satisfies ReadonlyArray<{name: "add-product" | TutorialName; title: string; description: string; Icon: typeof Store; tone: string}>;

type Screen = "home" | "product" | "guided-product" | "browse";
type Props = {
  onClose: () => void;
  onStartLesson: (name: TutorialName) => void;
  progress: TutorialProgress;
  storageAvailable: boolean;
  certification: AcademyStatus | null;
};

export default function TutorialLibrary({
  onClose, onStartLesson, progress, storageAvailable, certification,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const screenHeading = useRef<HTMLHeadingElement>(null);
  const productCard = useRef<HTMLButtonElement>(null);
  const browseLink = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<Screen>("home");
  const closing = useRef(false);
  const leaveAction = useRef<(() => void) | null>(null);
  const stayButton = useRef<HTMLButtonElement>(null);
  const screenId = useId();
  const [screen, setScreen] = useState<Screen>("home");
  const [query, setQuery] = useState("");
  const [openDrafts, setOpenDrafts] = useState(false);
  const [guideState, setGuideState] = useState({ dirty: false, busy: false });
  const [confirmExit, setConfirmExit] = useState(false);
  const [openPaths, setOpenPaths] = useState<string[]>([]);
  const [category, setCategory] = useState("All lessons");
  const [browseView, setBrowseView] = useState<"all" | "paths">("paths");

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    if (!element?.open) element?.showModal();
    first.current?.focus({ preventScroll: true });
    animateTutorialElement(element, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "translateY(0)" }], tutorialMotion.panel);
    return () => {
      cancelTutorialMotion(element);
      requestAnimationFrame(() => {
        const returnTo = previous?.isConnected && previous !== document.body
          ? previous : document.querySelector<HTMLElement>('[title="Help & tutorials"]');
        returnTo?.focus({ preventScroll: true });
      });
    };
  }, []);

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.scrollTop = 0;
    if (screen !== "home") {
      screenHeading.current?.focus({ preventScroll: true });
    } else if (returnFocus.current === "product") {
      productCard.current?.focus({ preventScroll: true });
    } else if (returnFocus.current === "browse") {
      browseLink.current?.focus({ preventScroll: true });
    }
    returnFocus.current = screen;
  }, [screen]);

  useEffect(() => { if (confirmExit) stayButton.current?.focus(); }, [confirmExit]);

  const completed = certification
    ? Object.entries(tutorialCatalog).filter(([name, lesson]) => academyLessonReviews(certification, name).length === lesson.steps.length).length
    : Object.values(progress).filter(entry => entry?.complete).length;
  const total = Object.keys(tutorialCatalog).length;
  const resume = (Object.entries(progress) as [TutorialName, NonNullable<TutorialProgress[TutorialName]>][])
    .filter(([, entry]) => !entry.complete).sort((a, b) => b[1].updatedAt - a[1].updatedAt)[0];
  const matches = useMemo(() => matchingTutorials(query, category), [category, query]);
  const showMatches = browseView === "all" || Boolean(query.trim()) || category !== "All lessons";

  function leave(after = onClose) {
    if (closing.current) return;
    closing.current = true;
    const element = dialog.current;
    if (!element) { after(); return; }
    const current = getComputedStyle(element);
    const animation = animateTutorialElement(element, [
      { opacity: current.opacity, transform: current.transform },
      { opacity: 0, transform: "translateY(8px)" },
    ], tutorialMotion.exit);
    if (animation) void animation.finished.then(after, () => {});
    else after();
  }
  function guardExit(after: () => void) {
    if (screen !== "guided-product") { after(); return; }
    if (guideState.busy) return;
    if (!guideState.dirty) { after(); return; }
    leaveAction.current = after;
    setConfirmExit(true);
  }

  function openGuide(startAtDrafts: boolean) {
    setOpenDrafts(startAtDrafts);
    setGuideState({ dirty: false, busy: false });
    setScreen("guided-product");
  }

  function statusOf(name: TutorialName) {
    const saved = progress[name], lesson = tutorialCatalog[name];
    if (certification) {
      const count = academyLessonReviews(certification, name).length;
      return count === lesson.steps.length ? "Reviewed" : count ? `${count}/${lesson.steps.length} reviewed` : lesson.duration;
    }
    if (saved?.complete) return "Reviewed";
    if (saved?.reviewed.length) return `${saved.reviewed.length}/${lesson.steps.length} reviewed`;
    return saved ? "Started" : lesson.duration;
  }

  function catalogCard(name: TutorialName) {
    const lesson = tutorialCatalog[name], reviewed = statusOf(name) === "Reviewed";
    return (
      <li key={name}>
        <button className={s.card} type="button" data-course-card={name} onClick={() => onStartLesson(name)}>
          <span className={s.catalogIcon}>{reviewed ? <Check size={18} aria-hidden="true"/> : <BookOpen size={18} aria-hidden="true"/>}</span>
          <span className={s.cardTitle}>{lesson.label}</span>
          <span className={s.cardDescription}>{lesson.description}</span>
          <span className={s.cardFoot}><span>{statusOf(name)}</span><ArrowRight size={17} aria-hidden="true"/></span>
        </button>
      </li>
    );
  }

  return (
    <dialog data-academy-library ref={dialog} className={s.dialog} aria-labelledby={screenId}
      onCancel={event => { event.preventDefault(); guardExit(() => leave()); }}
      onClick={event => { if (event.target === event.currentTarget) guardExit(() => leave()); }}>
      <div className={s.frame}>
        <header className={screen === "guided-product" ? `${s.rail} ${s.guidedRail}` : s.rail}>
          <div className={s.brand}><span><BookOpen size={16} aria-hidden="true"/></span> LINKWE ACADEMY</div>
          <button ref={first} type="button" className={s.iconButton} disabled={screen === "guided-product" && guideState.busy} onClick={() => guardExit(() => leave())} aria-label="Close tutorials"><X size={21} aria-hidden="true"/></button>
        </header>

        {screen === "home" ? <>
          <div className={s.intro}>
            <div>
              <p className={s.eyebrow}>VENDOR COURSE</p>
              <h2 id={screenId}>Learn to sell on LinkWe</h2>
              <p className={s.lede}>Set up your shop, list what you sell and handle your first order.</p>
            </div>
            <div className={s.progressBox}>
              <label htmlFor={`${screenId}-progress`}>YOUR COURSE PROGRESS</label>
              <strong>{completed} <span>of {total} reviewed</span></strong>
              <progress id={`${screenId}-progress`} max={total} value={completed}/>
              {!storageAvailable && <small>Progress can’t be stored in this browser.</small>}
            </div>
          </div>

          <section className={s.certificate} aria-label="LinkWe course certification">
            <div>
              {certification?.certified ? <AcademyCourseBadge/> : <h3>Earn your LinkWe course badge</h3>}
              <p>{certification?.certified
                ? "Your badge appears on your public storefront and store cards."
                : "Review every step across all 36 lessons to earn a badge on your storefront and store cards."}</p>
              {!certification?.certified && <small>Earlier browser-only reviews don’t count toward the badge. You don’t have to publish a listing to earn it.</small>}
            </div>
            {certification && !certification.certified && <div className={s.certificateCount}>
              <strong>{certification.reviewedSteps.length} of {ACADEMY_STEP_KEYS.length}</strong>
              <span>steps recorded</span>
              <progress value={certification.reviewedSteps.length} max={ACADEMY_STEP_KEYS.length} aria-label="Certification steps recorded"/>
            </div>}
          </section>

          <section className={s.body} aria-label="Recommended lessons">
            <div className={s.sectionHeading}>
              <div><h3>Start here</h3><p>Six useful lessons for your first steps.</p></div>
              <button ref={browseLink} type="button" className={s.textButton} onClick={() => setScreen("browse")}>Explore all lessons <ArrowRight size={16} aria-hidden="true"/></button>
            </div>
            {resume && <button className={s.resume} type="button" data-course-card="resume" onClick={() => onStartLesson(resume[0])}>
              <span>Continue: <strong>{tutorialCatalog[resume[0]].label}</strong></span><ArrowRight size={17} aria-hidden="true"/>
            </button>}
            <ol className={s.grid}>
              {course.map(({ name, title, description, Icon, tone }, index) =>
                <li key={name}>
                  <button ref={name === "add-product" ? productCard : undefined}
                    type="button" className={s.card} data-course-card={name} data-featured={name === "add-product"}
                    onClick={() => name === "add-product" ? setScreen("product") : onStartLesson(name)}
                    aria-label={title}>
                    <span className={s.cardTop}>
                      <span className={s.courseIcon} data-tone={tone}><Icon size={23} aria-hidden="true"/></span>
                      <span>LESSON {String(index + 1).padStart(2, "0")}</span>
                    </span>
                    <span className={s.cardTitle}>{title}</span>
                    <span className={s.cardDescription}>{description}</span>
                    <span className={s.cardFoot}>
                      <span>{name === "add-product"
                        ? <><Clock3 size={14} aria-hidden="true"/> About 3 min</>
                        : statusOf(name)}</span>
                      <ArrowRight size={17} aria-hidden="true"/>
                    </span>
                  </button>
                </li>)}
            </ol>
          </section>
        </> : <section className={s.detail}>
          <button className={s.textButton} type="button"
            disabled={screen === "guided-product" && guideState.busy}
            onClick={() => guardExit(() => setScreen(screen === "guided-product" ? "product" : "home"))}>
            <ArrowLeft size={16} aria-hidden="true"/> {screen === "guided-product" ? "Back to lesson" : "Back to course"}
          </button>
          {confirmExit && <div className={s.exitNotice} role="group" aria-label="Leave unsaved product">
            <p>You have unsaved changes. Leaving now won’t save them.</p>
            <div>
              <button type="button" ref={stayButton} onClick={() => { setConfirmExit(false); leaveAction.current = null; }}>Keep editing</button>
              <button type="button" onClick={() => {
                const after = leaveAction.current;
                leaveAction.current = null;
                setConfirmExit(false);
                after?.();
              }}>Discard unsaved changes</button>
            </div>
          </div>}
          {screen === "product" ? <>
            <h2 id={screenId} className={s.srOnly} ref={screenHeading} tabIndex={-1}>Add a product</h2>
            <AddProductStarterLesson onStartForm={() => openGuide(false)} onOpenDrafts={() => openGuide(true)}/>
          </> : screen === "guided-product" ? <>
            <h2 id={screenId} className={s.srOnly} tabIndex={-1}>Guided product draft</h2>
            <GuidedProductForm startAtDrafts={openDrafts} onStateChange={setGuideState}/>
          </> : <>
            <h2 id={screenId} ref={screenHeading} tabIndex={-1}>All lessons</h2>
            <label className={s.search}>
              <Search size={19} aria-hidden="true"/>
              <input type="search" placeholder="Search products, orders, bookings…" aria-label="Search tutorials"
                value={query} onChange={event => setQuery(event.target.value)}/>
              {query && <button className={s.iconButton} type="button" onClick={() => setQuery("")} aria-label="Clear tutorial search"><X size={17} aria-hidden="true"/></button>}
            </label>
            <div className={s.filters} role="group" aria-label="Browse tutorials">
              <button type="button" aria-pressed={browseView === "all"} onClick={() => setBrowseView("all")}>All lessons</button>
              <button type="button" aria-pressed={browseView === "paths"} onClick={() => { setBrowseView("paths"); setCategory("All lessons"); setQuery(""); }}>Learning paths</button>
            </div>
            {showMatches ? <>
              <div className={s.filters} role="group" aria-label="Tutorial categories">
                {["All lessons", ...tutorialCategories].map(item =>
                  <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
              </div>
              <p className={s.results} role="status">{query.trim() ? `Results for “${query.trim()}”` : category} · {matches.length} {matches.length === 1 ? "lesson" : "lessons"}</p>
              {matches.length
                ? <ul className={s.grid}>{matches.map(([name]) => catalogCard(name))}</ul>
                : <p className={s.empty}>No matching lessons. Try a different search or category.</p>}
            </> : learningPaths.map(path =>
              <details className={s.path} key={path.title} open={openPaths.includes(path.title)} onToggle={event => {
                const opened = event.currentTarget.open;
                setOpenPaths(current => opened
                  ? current.includes(path.title) ? current : [...current, path.title]
                  : current.includes(path.title) ? current.filter(title => title !== path.title) : current);
              }}>
                <summary><span><strong>{path.title}</strong><span>{path.description}</span></span><small>{path.lessons.length} lessons</small></summary>
                <ul className={s.grid}>{path.lessons.map(catalogCard)}</ul>
              </details>)}
          </>}
        </section>}
      </div>
    </dialog>
  );
}
