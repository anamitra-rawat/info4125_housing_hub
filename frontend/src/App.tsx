import { createContext, useCallback, useContext, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Page = "home" | "listings" | "details" | "saved" | "about";
type Sort = "recent" | "low" | "high";

import { listings, type Listing } from "./listings";

function money(value: number | null) {
  return value === null ? "Contact management" : `$${value.toLocaleString()}`;
}

function yesNo(value: boolean | null) {
  return value === null ? "Contact management" : value ? "Yes" : "No";
}

const priceBuckets: Record<string, string> = { "Under $1,000": "<1000", "$1,000–$2,000": "1000-2000", "Over $2,000": "2000+" };
const leaseStartMonths: Record<string, number> = { August: 8, January: 1, May: 5, Other: 0 };
const leaseEndMonths: Record<string, number> = { December: 12, May: 5, August: 8, Other: 0 };
const areas = ["North Campus", "South Campus", "West Campus", "Collegetown", "Downtown"];
const amenityOptions = ["Laundry", "A/C", "Heating", "Parking", "Furnished", "Gym"];
const utilityOptions = ["Water", "Electricity", "Wi-Fi"];
const logoPath = "/logo/Ithaca Rental Finder Logo 1.png";
const headerLogoPath = "/logo/logo for header.png";

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const images: Record<string, string> = {
    heart: "/icons/heart 1.png",
    bed: "/icons/sleeping-2 1.png",
    bath: "/icons/bath 1.png",
    bike: "/icons/bike.png",
    calendar: "/icons/calendar 1.png",
    arrow: "/icons/right-arrow 1.png",
    image: "/icons/image 1.png",
    parking: "/icons/parking 1.png",
    water: "/icons/drops 1.png",
    wifi: "/icons/wifi 1.png",
    ac: "/icons/air-conditioner.png",
    bus: "/icons/bus-station.png",
    dishwasher: "/icons/dishwasher.png",
    fire: "/icons/fire.png",
    gym: "/icons/dumbbell.png",
    pet: "/icons/pet-care.png",
    plug: "/icons/plug.png",
    washer: "/icons/washer.png",
  };
  if (images[name]) {
    return <span className="icon-img" aria-hidden="true" style={{ "--icon-url": `url("${images[name]}")`, width: size, height: size } as React.CSSProperties} />;
  }

  const paths: Record<string, React.ReactNode> = {
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    "chevron-left": <path d="m15 18-6-6 6-6" />,
    "chevron-right": <path d="m9 18 6-6-6-6" />,
    walk: <><circle cx="13" cy="4.5" r="1.8" /><path d="m12 8-1.5 6M10.5 14 8 20.5M10.5 14l3 2.5 1 4M7.5 11.5 10 8.7l2-.7 2.5 2.5 2.5 1" /></>,
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function ListingPhoto({ url, alt, className = "", lazy = false }: {
  url?: string;
  alt: string;
  className?: string;
  lazy?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <div className={`photo-unavailable ${className}`}><Icon name="image" /> Photo unavailable</div>;
  }
  return <img className={className} src={url} alt={alt} loading={lazy ? "lazy" : "eager"} onError={() => setFailed(true)} />;
}

function amenityIcon(name: string) {
  const normalized = name.toLowerCase();
  if (normalized.includes("a/c") || normalized.includes("air")) return "ac";
  if (normalized.includes("bike")) return "bike";
  if (normalized.includes("bus")) return "bus";
  if (normalized.includes("dishwasher")) return "dishwasher";
  if (normalized.includes("gym")) return "gym";
  if (normalized.includes("laundry") || normalized.includes("washer") || normalized.includes("dryer") || normalized.includes("w/d")) return "washer";
  if (normalized.includes("parking")) return "parking";
  if (normalized.includes("pet")) return "pet";
  if (normalized.includes("water")) return "water";
  if (normalized.includes("wi-fi") || normalized.includes("wifi") || normalized.includes("internet")) return "wifi";
  if (normalized.includes("furnished")) return "bed";
  if (normalized.includes("electric")) return "plug";
  if (normalized.includes("heat")) return "fire";
  return "check";
}

function Button({ children, variant = "primary", onClick, className = "", type = "button" }: {
  children: React.ReactNode; variant?: "primary" | "secondary" | "ghost"; onClick?: () => void; className?: string; type?: "button" | "submit";
}) {
  return <button type={type} className={`btn btn-${variant} ${className}`} onClick={onClick}>{children}</button>;
}

function QuickSelect({ label, placeholder, value, options, onChange }: {
  label: string;
  placeholder: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<"down" | "up">("down");
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updateDirection = (height?: number) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const menuHeight = height ?? menuRef.current?.getBoundingClientRect().height ?? 220;
    const roomBelow = window.innerHeight - rect.bottom - 12;
    const roomAbove = rect.top - 56;
    setDirection(roomBelow < menuHeight && roomAbove > roomBelow ? "up" : "down");
  };

  useEffect(() => {
    if (!open) return;
    updateDirection();
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const reposition = () => updateDirection();
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  const choices = [{ label: placeholder, value: "" }, ...options.map((option) => ({ label: option, value: option }))];
  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    updateDirection(Math.min(choices.length * 38 + 12, 320));
    setOpen(true);
  };

  return (
    <div
      className={`quick-select ${open ? "open" : ""} ${direction === "up" ? "open-up" : ""}`}
      ref={ref}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest(".quick-select-menu")) return;
        toggleOpen();
      }}
    >
      <span>{label}</span>
      <button
        type="button"
        className={value ? "has-value" : ""}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {value || placeholder}
      </button>
      {open && (
        <div className="quick-select-menu" role="listbox" aria-label={label} ref={menuRef}>
          {choices.map((choice) => {
            const selected = value === choice.value;
            return (
              <button
                type="button"
                role="option"
                aria-selected={selected}
                className={selected ? "selected" : ""}
                key={choice.value || placeholder}
                onClick={() => { onChange(choice.value); setOpen(false); }}
              >
                {selected && <span aria-hidden="true">✓</span>}
                {choice.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LeaseDateSelect({ moveIn, moveOut, onMoveIn, onMoveOut }: {
  moveIn: string;
  moveOut: string;
  onMoveIn: (value: string) => void;
  onMoveOut: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [direction, setDirection] = useState<"down" | "up">("down");
  const [draftStart, setDraftStart] = useState(moveIn);
  const [draftEnd, setDraftEnd] = useState(moveOut);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const value = moveIn || moveOut ? `${moveIn || "Any start"} – ${moveOut || "Any end"}` : "";

  const updateDirection = (height?: number) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const menuHeight = height ?? menuRef.current?.getBoundingClientRect().height ?? 260;
    const roomBelow = window.innerHeight - rect.bottom - 12;
    const roomAbove = rect.top - 56;
    setDirection(roomBelow < menuHeight && roomAbove > roomBelow ? "up" : "down");
  };

  useEffect(() => {
    if (!open) return;
    setDraftStart(moveIn);
    setDraftEnd(moveOut);
    updateDirection();
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const reposition = () => updateDirection();
    document.addEventListener("mousedown", close);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, moveIn, moveOut]);

  const toggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    updateDirection(300);
    setOpen(true);
  };

  const apply = () => {
    onMoveIn(draftStart);
    onMoveOut(draftEnd);
    setOpen(false);
  };

  return (
    <div
      className={`quick-select lease-date-select ${open ? "open" : ""} ${direction === "up" ? "open-up" : ""}`}
      ref={ref}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest(".lease-date-menu")) return;
        toggleOpen();
      }}
    >
      <span>Lease dates</span>
      <button type="button" className={value ? "has-value" : ""} aria-haspopup="dialog" aria-expanded={open}>
        {value || "Select dates"}
      </button>
      {open && (
        <div className="lease-date-menu" role="dialog" aria-label="Choose lease dates" ref={menuRef}>
          <div className="lease-date-columns">
            <fieldset>
              <legend>Move-in</legend>
              {Object.keys(leaseStartMonths).map((option) => <button type="button" className={draftStart === option ? "selected" : ""} key={option} onClick={() => setDraftStart(option)}>{option}</button>)}
            </fieldset>
            <fieldset>
              <legend>Move-out</legend>
              {Object.keys(leaseEndMonths).map((option) => <button type="button" className={draftEnd === option ? "selected" : ""} key={option} onClick={() => setDraftEnd(option)}>{option}</button>)}
            </fieldset>
          </div>
          <div className="lease-date-actions">
            <button type="button" onClick={() => { setDraftStart(""); setDraftEnd(""); }}>Reset</button>
            <button type="button" onClick={apply}>Apply</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Logo({ onClick, header = false }: { onClick: () => void; header?: boolean }) {
  return (
    <button className="brand" onClick={onClick} aria-label="Ithaca Rental Finder home">
      <img className="brand-logo" src={header ? headerLogoPath : logoPath} alt="" aria-hidden="true" />
      <span><strong>Ithaca Rental Finder</strong></span>
    </button>
  );
}

function Nav({ page, navigate, savedCount }: { page: Page; navigate: (p: Page) => void; savedCount: number }) {
  const [open, setOpen] = useState(false);
  const go = (p: Page) => { navigate(p); setOpen(false); };
  return (
    <header className="nav">
      <div className="nav-inner">
        <Logo onClick={() => go("home")} header />
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Toggle navigation"><Icon name={open ? "close" : "menu"} /></button>
        <nav className={open ? "nav-links open" : "nav-links"} aria-label="Main navigation">
          <button className={page === "listings" ? "active" : ""} onClick={() => go("listings")}>Listings</button>
          <button className={page === "saved" ? "active" : ""} onClick={() => go("saved")}>Saved <span className="count">{savedCount}</span></button>
          <button className={page === "about" ? "active" : ""} onClick={() => go("about")}>About</button>
          <Button variant="secondary" onClick={() => alert("Sign in is coming soon. You can save listings without an account.")}>Sign in</Button>
        </nav>
      </div>
    </header>
  );
}

function SaveButton({ saved, toggle, label = false }: { saved: boolean; toggle: () => void; label?: boolean }) {
  return (
    <button className={label ? `save-wide ${saved ? "saved" : ""}` : `heart ${saved ? "saved" : ""}`} onClick={(e) => { e.stopPropagation(); toggle(); }} aria-label={saved ? "Remove from saved" : "Save listing"} aria-pressed={saved}>
      {label ? <Icon name="heart" /> : <svg className="heart-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="M20.8 4.7c-2.1-2-5.5-1.7-7.4.6L12 7l-1.4-1.7C8.7 3 5.3 2.7 3.2 4.7.8 7 .9 10.8 3.5 13.4L12 21l8.5-7.6c2.6-2.6 2.7-6.4.3-8.7Z" /></svg>}{label && <span>{saved ? "Saved" : "Save listing"}</span>}
    </button>
  );
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function PhotoCarousel({ photos, alt, index, setIndex, lazy = false, preloadNext = false }: {
  photos: string[];
  alt: string;
  index: number;
  setIndex: (index: number) => void;
  lazy?: boolean;
  preloadNext?: boolean;
}) {
  const count = photos.length;
  const go = (step: number) => setIndex((index + step + count) % count);
  const nextUrl = count > 1 ? photos[(index + 1) % count] : undefined;
  useEffect(() => {
    if (preloadNext && nextUrl) new Image().src = nextUrl;
  }, [preloadNext, nextUrl]);
  return (
    <div className="photo-carousel">
      <ListingPhoto key={photos[index]} url={photos[index]} alt={count > 1 ? `${alt} (photo ${index + 1} of ${count})` : alt} lazy={lazy && index === 0} />
      {count > 1 && (
        <>
          <button className="carousel-arrow prev" type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="Previous photo"><Icon name="chevron-left" size={20} /></button>
          <button className="carousel-arrow next" type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="Next photo"><Icon name="chevron-right" size={20} /></button>
          <span className="carousel-count" aria-hidden="true">{index + 1} / {count}</span>
        </>
      )}
    </div>
  );
}

const CAMPUS_DESTINATION = "Ho Plaza, Cornell University, Ithaca, NY";
const MAX_WALK_MINUTES = 45;

function commute(listing: Listing) {
  if (listing.walkMinutes === null) return null;
  if (listing.walkMinutes <= MAX_WALK_MINUTES) {
    return { short: `${listing.walkMinutes} min walk`, long: `${listing.walkMinutes} min walk to campus` };
  }
  const miles = listing.distanceKm === null ? null : (listing.distanceKm * 0.621).toFixed(1);
  return miles ? { short: `${miles} mi away`, long: `${miles} mi from campus` } : null;
}

function directionsUrl(listing: Listing) {
  const origin = listing.lat !== null && listing.lng !== null ? `${listing.lat},${listing.lng}` : `${listing.address}, ${listing.city}, NY`;
  const mode = listing.walkMinutes !== null && listing.walkMinutes <= MAX_WALK_MINUTES ? "walking" : "transit";
  const params = new URLSearchParams({ api: "1", origin, destination: CAMPUS_DESTINATION, travelmode: mode });
  return `https://www.google.com/maps/dir/?${params}`;
}

function NavigateLink({ listing, className = "navigate-link" }: { listing: Listing; className?: string }) {
  return (
    <a className={className} href={directionsUrl(listing)} target="_blank" rel="noreferrer" aria-label={`Navigate to campus from ${listing.address} (opens Google Maps in a new tab)`}>
      Navigate <Icon name="arrow" size={14} />
    </a>
  );
}

function CommuteLine({ listing }: { listing: Listing }) {
  const info = commute(listing);
  return (
    <p className="commute">
      <Icon name="walk" size={18} />
      <span>{info ? info.long : "Distance to campus unavailable"}</span>
      <NavigateLink listing={listing} />
    </p>
  );
}

const QuickViewContext = createContext<(listing: Listing) => void>(() => {});

function QuickView({ listing, saved, toggle, close, viewDetails }: {
  listing: Listing;
  saved: boolean;
  toggle: () => void;
  close: () => void;
  viewDetails: () => void;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const photos = listing.photos;
  const features = [...listing.amenities, ...listing.utilities];
  const activeThumbRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [photoIndex]);

  useEffect(() => {
    if (photos.length < 2) return;
    const onArrow = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setPhotoIndex((i) => (i + 1) % photos.length);
      if (event.key === "ArrowLeft") setPhotoIndex((i) => (i - 1 + photos.length) % photos.length);
    };
    document.addEventListener("keydown", onArrow);
    return () => document.removeEventListener("keydown", onArrow);
  }, [photos.length]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [close]);

  return (
    <div className="quick-view-layer">
      <div className="quick-view-backdrop" onClick={close} />
      <aside className="quick-view" ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="quick-view-title">
        <div className="quick-view-top">
          <span className="eyebrow">Quick view</span>
          <button ref={closeRef} className="quick-view-close" type="button" onClick={close} aria-label="Close quick view"><Icon name="close" /></button>
        </div>
        <div className="quick-view-scroll">
          <div className="quick-view-photo">
            <PhotoCarousel photos={photos} alt={`Photo of ${listing.address}`} index={photoIndex} setIndex={setPhotoIndex} preloadNext />
            <div className="card-badges"><span className="badge">{listing.type}</span>{listing.availableNow && <span className="availability-tag">Available now</span>}</div>
          </div>
          {photos.length > 1 && (
            <div className="quick-view-thumbs" aria-label="Choose photo">
              {photos.map((url, index) => (
                <button key={url} ref={index === photoIndex ? activeThumbRef : undefined} type="button" className={index === photoIndex ? "active" : ""} onClick={() => setPhotoIndex(index)} aria-label={`Show photo ${index + 1}`} aria-pressed={index === photoIndex}>
                  <ListingPhoto url={url} alt="" lazy />
                </button>
              ))}
            </div>
          )}
          <div className="quick-view-body">
            <h2 id="quick-view-title">{listing.title}</h2>
            <p className="location"><Icon name="pin" size={17} />{listing.address}, {listing.city}, NY</p>
            <CommuteLine listing={listing} />
            <p className="quick-view-price"><strong>{money(listing.price)}</strong> / person / month</p>
            <p className="quick-view-total">{money(listing.totalRent)} total monthly rent{listing.priceGuessed && " · per-person price estimated"}</p>
            <div className="quick-view-facts">
              <div><strong>{listing.beds === 0 ? "Studio" : listing.beds ?? "—"}</strong><span>bedrooms</span></div>
              <div><strong>{listing.baths ?? "—"}</strong><span>bathrooms</span></div>
              <div><strong>{listing.length === null ? "—" : `${listing.length} mo.`}</strong><span>lease</span></div>
            </div>
            <p className="dates"><Icon name="calendar" size={18} />{listing.start} – {listing.end}</p>
            <dl className="quick-view-list">
              <div><dt>Furnished</dt><dd>{yesNo(listing.furnished)}</dd></div>
              <div><dt>Pets allowed</dt><dd>{yesNo(listing.pets)}</dd></div>
              <div><dt>Parking</dt><dd>{yesNo(listing.parking)}</dd></div>
              <div><dt>Laundry</dt><dd>{listing.laundry ?? "Contact management"}</dd></div>
            </dl>
            {features.length > 0 && <div className="quick-view-chips">{features.map((feature) => <span key={feature}>{feature}</span>)}</div>}
          </div>
        </div>
        <div className="quick-view-actions">
          <button className="btn btn-primary" type="button" onClick={viewDetails}>View full details <Icon name="arrow" /></button>
          <div>
            <SaveButton saved={saved} toggle={toggle} label />
            <a className="btn btn-secondary" href={listing.sourceUrl} target="_blank" rel="noreferrer">Original listing</a>
          </div>
          <small>via {listing.source} · verify details with the source</small>
        </div>
      </aside>
    </div>
  );
}

function ListingCard({ listing, saved, onSave, onView }: { listing: Listing; saved: boolean; onSave: () => void; onView: () => void }) {
  const chips = [...listing.amenities, ...listing.utilities].slice(0, 3);
  const more = listing.amenities.length + listing.utilities.length - chips.length;
  const allAmenities = [...listing.amenities, ...listing.utilities];
  const [amenitiesPinned, setAmenitiesPinned] = useState(false);
  const [amenitiesHovered, setAmenitiesHovered] = useState(false);
  const amenitiesRef = useRef<HTMLDivElement>(null);
  const amenitiesVisible = amenitiesPinned || amenitiesHovered;
  const openQuickView = useContext(QuickViewContext);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [manualPhoto, setManualPhoto] = useState(false);
  const photoCount = listing.photos.length;

  useEffect(() => {
    if (!hovering || manualPhoto || photoCount < 2 || prefersReducedMotion()) return;
    const timer = window.setInterval(() => setPhotoIndex((i) => (i + 1) % photoCount), 1300);
    return () => window.clearInterval(timer);
  }, [hovering, manualPhoto, photoCount]);

  useEffect(() => {
    if (!amenitiesPinned) return;
    const close = (event: MouseEvent) => {
      if (!amenitiesRef.current?.contains(event.target as Node)) setAmenitiesPinned(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAmenitiesPinned(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [amenitiesPinned]);

  return (
    <article
      className="listing-card"
      tabIndex={0}
      aria-label={`${listing.title}, ${money(listing.price)} per person per month. Press Enter to view details.`}
      onKeyDown={(event) => { if (event.key === "Enter" && event.target === event.currentTarget) onView(); }}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => { setHovering(false); setManualPhoto(false); setPhotoIndex(0); }}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('a, button, [role="button"]')) return;
        onView();
      }}
    >
      <div className="card-image">
        <PhotoCarousel photos={listing.photos} alt={`Photo of ${listing.address}`} index={photoIndex} setIndex={(i) => { setManualPhoto(true); setPhotoIndex(i); }} lazy preloadNext={hovering} />
        <div className="card-badges"><a className="badge" href={listing.sourceUrl} target="_blank" rel="noreferrer" aria-label={`${listing.type} — view original listing (opens in new tab)`}>{listing.type}</a>{listing.availableNow && <span className="availability-tag" title={`Available at time of collection. ${listing.updated}`}>Available now</span>}</div>
        <SaveButton saved={saved} toggle={onSave} />
        <button className="quick-view-trigger" type="button" onClick={() => openQuickView(listing)} aria-haspopup="dialog" aria-label={`Quick view: ${listing.title}`}>Quick view</button>
      </div>
      <div className="card-body">
        <div className="card-heading">
          <h3>{listing.title}</h3>
          <p><strong>{money(listing.price)}</strong> / person / month</p>
        </div>
        {listing.priceGuessed && <small>Per-person price estimated from assumed unit rent</small>}
        <p className="location"><Icon name="pin" size={17} />{listing.address}</p>
        <div className="facts">
          <span><Icon name="bed" />{listing.beds === 0 ? "Studio" : listing.beds === null ? "Bedrooms: Contact management" : `${listing.beds} Beds`}</span>
          <span><Icon name="bath" />{listing.baths === null ? "Bathrooms: Contact management" : `${listing.baths} Bath${listing.baths !== 1 ? "s" : ""}`}</span>
          {commute(listing) && <span><Icon name="walk" />{commute(listing)!.short}</span>}
        </div>
        <p className="dates"><Icon name="calendar" size={18} />{listing.start} – {listing.end} {listing.length === null ? "" : `(${listing.length} mo.)`}</p>
        <div
          className={`amenity-tooltip-wrap ${amenitiesVisible ? "show" : ""}`}
          ref={amenitiesRef}
          role="button"
          tabIndex={0}
          aria-expanded={amenitiesVisible}
          aria-describedby={`amenities-${listing.id}`}
          onClick={() => setAmenitiesPinned((current) => !current)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setAmenitiesPinned((current) => !current);
            }
          }}
          onMouseEnter={() => setAmenitiesHovered(true)}
          onMouseLeave={() => setAmenitiesHovered(false)}
        >
          <div className="chips">{chips.map((chip) => <span key={chip}>{chip}</span>)}{more > 0 && <span>+{more} more</span>}</div>
          <div className="amenity-tooltip" id={`amenities-${listing.id}`} role="tooltip">
            <strong>Amenities:</strong>
            <ul>{allAmenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>
          </div>
        </div>
        <div className="card-footer">
          <small>via {listing.source}</small>
        </div>
      </div>
    </article>
  );
}

function Home({ onSearch, view, saved, toggle }: { onSearch: (selection: Partial<FilterState>) => void; view: (l: Listing) => void; saved: Set<string>; toggle: (id: string) => void }) {
  const [location, setLocation] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [moveOut, setMoveOut] = useState("");
  const [budget, setBudget] = useState("");
  const search = () => onSearch({
    prices: budget ? [budget] : [],
    leaseStarts: moveIn ? [moveIn] : [],
    leaseEnds: moveOut ? [moveOut] : [],
    areas: location ? [location] : [],
  });
  return (
    <main>
      <section className="hero" aria-labelledby="hero-title" aria-describedby="hero-image-description">
        <span id="hero-image-description" className="sr-only">A bright, upscale apartment living room with large windows, plants, lounge chairs, and warm natural light.</span>
        <div className="hero-inner">
          <div className="hero-copy">
            <h1 id="hero-title">Find off&#8209;campus housing that fits <em>your needs.</em></h1>
            <p>Search Ithaca rentals and sublets near Cornell by price, lease dates, area, and amenities.</p>
            <div className="hero-actions">
              <Button onClick={search}>Find housing <Icon name="arrow" /></Button>
            </div>
          </div>
        </div>
        <form className="quick-search" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <QuickSelect label="Area" placeholder="Choose area" value={location} options={areas} onChange={setLocation} />
          <LeaseDateSelect moveIn={moveIn} moveOut={moveOut} onMoveIn={setMoveIn} onMoveOut={setMoveOut} />
          <QuickSelect label="Budget" placeholder="Choose budget" value={budget} options={Object.keys(priceBuckets)} onChange={setBudget} />
          <Button type="submit" className="search-submit"><Icon name="search" /> Search</Button>
        </form>
      </section>

      <section className="section how" aria-label="Search steps">
        <div className="steps">
          {[["01", "Search", "Set the details that matter most, or jump right in and browse every listing."], ["02", "Compare", "See costs, lease dates, locations, and student-friendly amenities at a glance."], ["03", "Explore", "Save your favorites and visit the original listing when you're ready."]].map((s) => (
            <article key={s[0]}><span>{s[0]}</span><h3>{s[1]}</h3><p>{s[2]}</p></article>
          ))}
        </div>
      </section>

      <section className="section featured">
        <div className="section-row"><div><h2>New listings</h2></div><button onClick={() => onSearch({})}>View all listings <Icon name="arrow" /></button></div>
        <div className="featured-grid">{listings.slice(0, 3).map((l) => <ListingCard key={l.id} listing={l} saved={saved.has(l.id)} onSave={() => toggle(l.id)} onView={() => view(l)} />)}</div>
      </section>
    </main>
  );
}

type FilterState = {
  prices: string[];
  bedrooms: string[];
  bathrooms: string[];
  leaseStarts: string[];
  leaseEnds: string[];
  areas: string[];
  types: string[];
  amenities: string[];
  utilities: string[];
};
const emptyFilters: FilterState = {
  prices: [],
  bedrooms: [],
  bathrooms: [],
  leaseStarts: [],
  leaseEnds: [],
  areas: [],
  types: [],
  amenities: [],
  utilities: [],
};

function CheckboxGroup({ title, options, selected, toggle }: { title: string; options: string[]; selected: string[]; toggle: (v: string) => void }) {
  return <fieldset><legend>{title}</legend>{options.map((o) => <label className="check-row" key={o}><input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} /><span className="box"><Icon name="check" size={14} /></span>{o}</label>)}</fieldset>;
}

function paginationItems(current: number, total: number) {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);

  const start = Math.max(1, Math.min(current - 1, total - 2));
  const visible = [...new Set([1, start, start + 1, start + 2, total])];

  return visible.flatMap<number | string>((page, index) => {
    const previous = visible[index - 1] ?? page;
    const gap = page - previous;
    if (gap > 2) return [`gap-before-${page}`, page];
    if (gap === 2) return [previous + 1, page];
    return [page];
  });
}

function ListingsPage({ saved, toggle, view, filters, setFilters }: {
  saved: Set<string>; toggle: (id: string) => void; view: (l: Listing) => void;
  filters: FilterState; setFilters: Dispatch<SetStateAction<FilterState>>;
}) {
  const [groupSize, setGroupSize] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [page, setPage] = useState(1);
  const [mobileFilters, setMobileFilters] = useState(false);
  const update = (key: keyof FilterState, value: string) => {
    setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value] }));
    setPage(1);
  };
  const active = (Object.keys(filters) as (keyof FilterState)[]).flatMap((key) =>
    filters[key].map((value) => ({ key, value }))
  );
  const [results, setResults] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setResults([]);
    fetch("/api/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        price_buckets: filters.prices.map((value) => priceBuckets[value]),
        bedrooms: filters.bedrooms.map((value) => value === "Studio" ? 0 : parseInt(value)),
        bathrooms: filters.bathrooms.map((value) => parseInt(value)),
        lease_start_months: filters.leaseStarts.map((value) => leaseStartMonths[value]),
        lease_end_months: filters.leaseEnds.length ? filters.leaseEnds.map((value) => leaseEndMonths[value]) : undefined,
        preferred_areas: filters.areas.length ? filters.areas : undefined,
        rental_types: filters.types.map((value) => value === "Lease" ? "Leased" : "Sublet"),
        group_size: groupSize ? Number(groupSize) : null,
        sort_by: sort === "low" ? "price_low" : sort === "high" ? "price_high" : "recent",
        want_washer_dryer: filters.amenities.includes("Laundry"),
        want_ac: filters.amenities.includes("A/C"),
        want_heating: filters.amenities.includes("Heating"),
        want_parking: filters.amenities.includes("Parking"),
        want_furnished: filters.amenities.includes("Furnished"),
        want_gym: filters.amenities.includes("Gym"),
        want_water_covered: filters.utilities.includes("Water"),
        want_electricity_covered: filters.utilities.includes("Electricity"),
        want_wifi_covered: filters.utilities.includes("Wi-Fi"),
      }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load matches. Please try again shortly.");
        const data: { matches: { id: string; score: number }[] } = await response.json();
        const byId = new Map(listings.map((listing) => [listing.id, listing]));
        const matched = data.matches.map((match) => byId.get(match.id));
        if (matched.some((listing) => !listing)) throw new Error("Listing data changed. Please refresh the page.");
        if (!controller.signal.aborted) setResults(matched as Listing[]);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, sort, groupSize]);
  const pageItems = results.slice((page - 1) * 12, page * 12);
  const pages = Math.ceil(results.length / 12);
  return (
    <main className="results-page">
      <section className="results-header">
        <div><span className="eyebrow">Listings</span><h1>Homes in Ithaca</h1><p>Hard filters narrow results. Preferences rank matching listings higher.</p></div>
        <fieldset className="sort"><legend>Sort by</legend>{(["recent", "high", "low"] as const).map((value) => <label key={value}><input type="radio" name="sort" value={value} checked={sort === value} onChange={(e) => { setSort(e.target.value as Sort); setPage(1); }} />{value === "recent" ? "Recent listing" : value === "high" ? "Price highest" : "Price lowest"}</label>)}</fieldset>
      </section>
      <div className="mobile-filter-row"><Button variant="secondary" onClick={() => setMobileFilters(!mobileFilters)}>Filters {active.length > 0 && `(${active.length})`}</Button><span>{results.length} listings</span></div>
      <div className="results-layout">
        <aside className={mobileFilters ? "filters mobile-open" : "filters"}>
          <div className="filter-title"><div><h2>Filters</h2><small>Hard filters remove listings</small></div>{(active.length > 0 || groupSize) && <button onClick={() => { setFilters(emptyFilters); setGroupSize(""); setPage(1); }}>Clear all</button>}</div>
          <div className="filter-section-label"><span>Hard filters</span><small>Must match</small></div>
          <label className="group-filter">Group size<select value={groupSize} onChange={(e) => { setGroupSize(e.target.value); setPage(1); }}><option value="">Any group size</option>{Array.from({ length: 19 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "person" : "people"}</option>)}</select></label>
          <p className="filter-note">Capacity assumes one person per bedroom. Rooms and studios fit one.</p>
          <CheckboxGroup title="Price per person" options={Object.keys(priceBuckets)} selected={filters.prices} toggle={(v) => update("prices", v)} />
          <CheckboxGroup title="Bedrooms" options={["Studio", "1", "2", "3", "4+"]} selected={filters.bedrooms} toggle={(v) => update("bedrooms", v)} />
          <CheckboxGroup title="Bathrooms" options={["1", "2", "3+"]} selected={filters.bathrooms} toggle={(v) => update("bathrooms", v)} />
          <CheckboxGroup title="Lease starts" options={Object.keys(leaseStartMonths)} selected={filters.leaseStarts} toggle={(v) => update("leaseStarts", v)} />
          <CheckboxGroup title="Rental type" options={["Lease", "Sublet"]} selected={filters.types} toggle={(v) => update("types", v)} />
          <div className="filter-section-label preference-label"><span>Preferences</span><small>Rank higher when matched</small></div>
          <CheckboxGroup title="Amenities" options={amenityOptions} selected={filters.amenities} toggle={(v) => update("amenities", v)} />
          <CheckboxGroup title="Covered utilities" options={utilityOptions} selected={filters.utilities} toggle={(v) => update("utilities", v)} />
          <Button className="apply-mobile" onClick={() => setMobileFilters(false)}>Show {results.length} listings</Button>
        </aside>
        <section className="results-content">
          <div className="results-meta">
            <p role="status">{loading ? "Finding matches…" : error ? "Matches unavailable" : <><strong>{results.length} listings</strong> match your search</>}</p>
            {active.length > 0 && (
              <div className="active-chips">
                {active.map(({ key, value }) => {
                  const label = key === "leaseStarts" ? `Starts: ${value}` : key === "leaseEnds" ? `Ends: ${value}` : value;
                  return <button key={`${key}-${value}`} aria-label={`Remove ${label} filter`} onClick={() => update(key, value)}>{label} <span aria-hidden="true">×</span></button>;
                })}
              </div>
            )}
          </div>
          {loading ? <p>Loading listings…</p> : error ? <p role="alert">{error}</p> : pageItems.length ? <div className="results-grid">{pageItems.map((l) => <ListingCard key={l.id} listing={l} saved={saved.has(l.id)} onSave={() => toggle(l.id)} onView={() => view(l)} />)}</div> : <EmptyState title="No listings match your search" text="Some of your requirements may be too restrictive. Try removing one or two filters to see more homes." action="Clear all filters" onAction={() => { setFilters(emptyFilters); setGroupSize(""); setPage(1); }} />}
          {pages > 1 && (
            <nav className="pagination" aria-label="Listings pagination">
              <div className="pagination-controls">
                <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  <Icon name="chevron-left" size={18} />
                </button>
                {paginationItems(page, pages).map((item) =>
                  typeof item === "number" ? (
                    <button type="button" key={item} aria-label={`Page ${item}`} aria-current={item === page ? "page" : undefined} onClick={() => setPage(item)}>
                      {item}
                    </button>
                  ) : <span className="pagination-gap" aria-hidden="true" key={item}>…</span>
                )}
                <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}>
                  <Icon name="chevron-right" size={18} />
                </button>
              </div>
              <p className="pagination-summary" role="status">Showing {(page - 1) * 12 + 1}–{Math.min(page * 12, results.length)} of {results.length}</p>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}

function EmptyState({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) {
  return <div className="empty-state"><div className="empty-house"><span></span></div><h2>{title}</h2><p>{text}</p><Button onClick={onAction}>{action}</Button></div>;
}

function ListingMap({ listing }: { listing: Listing }) {
  if (listing.lat === null || listing.lng === null) return <p>{listing.address}, {listing.city}, NY — map unavailable</p>;
  const center: [number, number] = [listing.lat, listing.lng];
  return (
    <div className="map-card">
      <MapContainer key={listing.id} center={center} zoom={15} scrollWheelZoom={false} className="leaflet-map" zoomControl={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker center={center} radius={10} pathOptions={{ color: "#6f2d32", fillColor: "#6f2d32", fillOpacity: 0.9, weight: 3 }}>
          <Popup>
            <strong>{listing.title}</strong><br />
            {listing.address}<br />
            {listing.city}, NY
          </Popup>
        </CircleMarker>
      </MapContainer>
      <span className="map-label"><Icon name="pin" />{listing.address}</span>
    </div>
  );
}

function ListingGallery({ listing }: { listing: Listing }) {
  const [expanded, setExpanded] = useState(false);
  const [cover, ...otherPhotos] = listing.photos;
  const layout = listing.photos.length <= 1 ? "gallery-single" : listing.photos.length === 2 ? "gallery-pair" : "";
  return (
    <section aria-label="Listing photos">
      <div className="gallery-actions">
        <a className="btn btn-secondary" href={listing.sourceUrl} target="_blank" rel="noreferrer" aria-label="View original listing (opens in new tab)">
          View original listing <Icon name="arrow" />
        </a>
        {otherPhotos.length > 0 && (
          <button className="btn btn-secondary" type="button" aria-expanded={expanded} aria-controls="listing-photos" onClick={() => setExpanded(!expanded)}>
            <Icon name="image" /> {expanded ? "Show fewer photos" : `Show ${listing.photos.length} collected photos`}
          </button>
        )}
      </div>
      <div className={`gallery ${expanded ? "gallery-expanded" : layout}`} id="listing-photos">
        <ListingPhoto className="gallery-main" url={cover} alt={`Photo of ${listing.address}`} />
        {otherPhotos.slice(0, expanded ? otherPhotos.length : 2).map((url, index) => (
          <ListingPhoto key={url} className="gallery-secondary" url={url} alt={`Photo ${index + 2} of ${listing.address}`} lazy />
        ))}
      </div>
    </section>
  );
}

function Details({ listing, saved, toggle, back }: { listing: Listing; saved: boolean; toggle: () => void; back: () => void }) {
  const detailAmenities = listing.amenities;
  return (
    <main className="detail-page">
      <button className="back-link" onClick={back}>← Back to listings</button>
      <ListingGallery key={listing.id} listing={listing} />
      <div className="detail-layout">
        <article className="detail-main">
          <div className="detail-heading"><div><a className="badge inline" href={listing.sourceUrl} target="_blank" rel="noreferrer" aria-label={`${listing.type} — view original listing (opens in new tab)`}>{listing.type}</a>{listing.availableNow && <span className="availability-tag" title={`Available at time of collection. ${listing.updated}`}>Available now</span>}<span className="updated">{listing.updated}</span><h1>{listing.title}</h1><p><Icon name="pin" size={18} />{listing.address}, {listing.city}, NY</p></div><SaveButton saved={saved} toggle={toggle} label /></div>
          <div className="detail-facts"><div><strong>{money(listing.price)}</strong><span>per person / month</span></div><div><strong>{listing.beds === 0 ? "Studio" : listing.beds ?? "Contact management"}</strong><span>bedrooms</span></div><div><strong>{listing.baths ?? "Contact management"}</strong><span>bathrooms</span></div><div><strong>{listing.length === null ? "Contact management" : `${listing.length} mo.`}</strong><span>lease length</span></div></div>
          <section className="detail-section"><h2>About this home</h2><p>{listing.description}</p></section>
          <section className="detail-section"><h2>Amenities</h2><div className="amenity-list">{!detailAmenities.length && <span>Contact management</span>}{detailAmenities.map((a) => <span key={a}><Icon name={amenityIcon(a)} />{a}</span>)}</div></section>
          <section className="detail-section"><h2>Utilities covered</h2><div className="amenity-list">{!listing.utilities.length && <span>Contact management</span>}{listing.utilities.map((a) => <span key={a}><Icon name={amenityIcon(a)} />{a}</span>)}</div></section>
          <section className="detail-section"><h2>Location</h2><CommuteLine listing={listing} /><ListingMap listing={listing} /></section>
        </article>
        <aside className="source-card">
          <span className="eyebrow">Listing details</span>
          <h2>Interested in this home?</h2>
          <p>Continue to the original listing to confirm availability, ask questions, or apply.</p>
          <dl><div><dt>Lease dates</dt><dd>{listing.start} – {listing.end}</dd></div><div><dt>Total monthly rent</dt><dd>{money(listing.totalRent)}</dd></div><div><dt>Furnished</dt><dd>{yesNo(listing.furnished)}</dd></div><div><dt>Pets allowed</dt><dd>{yesNo(listing.pets)}</dd></div><div><dt>Parking</dt><dd>{yesNo(listing.parking)}</dd></div><div><dt>Laundry</dt><dd>{listing.laundry ?? "Contact management"}</dd></div><div><dt>Original source</dt><dd>{listing.source}</dd></div></dl>
          <p>Per-person rent uses the listed occupancy, not your group size.</p>
          {listing.priceGuessed && <p>Rent was assumed to be for the whole unit. Confirm pricing with the source.</p>}
          <a className="btn btn-primary" href={listing.sourceUrl} target="_blank" rel="noreferrer">View original listing <Icon name="arrow" /></a>
          <small>Opens in a new tab. Always verify listing details directly with the source.</small>
        </aside>
      </div>
    </main>
  );
}

function SavedPage({ savedListings, toggle, view, browse }: { savedListings: Listing[]; toggle: (id: string) => void; view: (l: Listing) => void; browse: () => void }) {
  return <main className="standard-page"><div className="page-heading"><span className="eyebrow">Saved</span><h1>Saved listings</h1><p>Listings saved during this session.</p></div>{savedListings.length ? <><div className="saved-summary"><p><strong>{savedListings.length} home{savedListings.length !== 1 ? "s" : ""}</strong> saved this session</p><Button variant="secondary" onClick={browse}>Keep browsing</Button></div><div className="results-grid saved-grid">{savedListings.map((l) => <ListingCard key={l.id} listing={l} saved onSave={() => toggle(l.id)} onView={() => view(l)} />)}</div></> : <EmptyState title="No saved listings" text="Use the heart button on a listing to save it here." action="Browse listings" onAction={browse} />}</main>;
}

function About({ browse }: { browse: () => void }) {
  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="about-lede">
          <span className="eyebrow">About Ithaca Rental Finder</span>
          <h1>Off-campus housing search for Ithaca.</h1>
          <p>Compare rental and sublet listings by cost, location, lease timing, amenities, and source.</p>
          <Button onClick={browse}>Explore listings <Icon name="arrow" /></Button>
        </div>
        <figure className="logo-art">
          <img src={logoPath} alt="Ithaca Rental Finder architectural logo" />
          <figcaption>Housing information organized for Cornell students searching in Ithaca.</figcaption>
        </figure>
      </section>
      <section className="mission"><div><span className="eyebrow">Data shown</span><h2>Listing details</h2></div><div><p>Each listing shows price per person, total monthly rent, bedroom and bathroom counts, lease dates, area, amenities, utilities, and original source.</p><p>Use the original listing link to confirm availability, contact the publisher, or apply.</p></div></section>
      <section className="values">{[["Compare costs", "View per-person and total monthly rent."], ["Check lease dates", "See start date, end date, and lease length."], ["Filter requirements", "Narrow listings by price, area, rental type, and amenities."]].map((v, i) => <article key={v[0]}><span>0{i + 1}</span><h3>{v[0]}</h3><p>{v[1]}</p></article>)}</section>
    </main>
  );
}

function Footer({ navigate }: { navigate: (p: Page) => void }) {
  return <footer><div><Logo onClick={() => navigate("home")} /><p>Off-campus rental and sublet listings for Ithaca.</p></div><div><strong>Explore</strong><button onClick={() => navigate("listings")}>Listings</button><button onClick={() => navigate("saved")}>Saved</button><button onClick={() => navigate("about")}>About</button></div><div><strong>Listings</strong><p>Verify price, availability, lease terms, and fees with the original publisher.</p></div><div className="footer-contact"><strong>Contact</strong><p>Questions, corrections, or a listing to report? Get in touch.</p><a href="mailto:customerservice@ithacarentalfinder.com">customerservice@ithacarentalfinder.com</a></div><small>© 2026 Ithaca Rental Finder</small></footer>;
}

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [route, detailId] = hash.split("/");
  const page = ["home", "listings", "details", "saved", "about"].includes(route) ? route as Page : "home";
  const listing = page === "details" ? listings.find((item) => item.id === detailId) ?? listings[0] : listings[0];
  return { page, listing };
}

function routeFor(page: Page, listing?: Listing) {
  return page === "details" ? `#/details/${listing?.id ?? listings[0].id}` : `#/${page}`;
}

export default function App() {
  const initialRoute = readRoute();
  const [page, setPage] = useState<Page>(initialRoute.page);
  const [selected, setSelected] = useState<Listing>(initialRoute.listing);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [previousPage, setPreviousPage] = useState<Page>("listings");
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [quickView, setQuickView] = useState<Listing | null>(null);
  const closeQuickView = useCallback(() => setQuickView(null), []);
  useEffect(() => {
    if (!window.location.hash) window.history.replaceState(null, "", routeFor(page, selected));
    const syncRoute = () => {
      const next = readRoute();
      setPage(next.page);
      if (next.page === "details") setSelected(next.listing);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, [page, selected]);
  const navigate = (p: Page) => {
    setPage(p);
    window.location.hash = routeFor(p, selected);
    window.scrollTo(0, 0);
  };
  const search = (selection: Partial<FilterState>) => {
    setFilters({ ...emptyFilters, ...selection });
    navigate("listings");
  };
  const view = (l: Listing) => {
    setPreviousPage(page === "saved" ? "saved" : "listings");
    setSelected(l);
    setPage("details");
    window.location.hash = routeFor("details", l);
    window.scrollTo(0, 0);
  };
  const toggle = (id: string) => setSaved((current) => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; });
  return (
    <QuickViewContext.Provider value={setQuickView}>
    <div className="app">
      <Nav page={page} navigate={navigate} savedCount={saved.size} />
      {page === "home" && <Home onSearch={search} view={view} saved={saved} toggle={toggle} />}
      {page === "listings" && <ListingsPage saved={saved} toggle={toggle} view={view} filters={filters} setFilters={setFilters} />}
      {page === "details" && <Details listing={selected} saved={saved.has(selected.id)} toggle={() => toggle(selected.id)} back={() => navigate(previousPage)} />}
      {page === "saved" && <SavedPage savedListings={listings.filter((l) => saved.has(l.id))} toggle={toggle} view={view} browse={() => navigate("listings")} />}
      {page === "about" && <About browse={() => navigate("listings")} />}
      <Footer navigate={navigate} />
      {quickView && <QuickView listing={quickView} saved={saved.has(quickView.id)} toggle={() => toggle(quickView.id)} close={closeQuickView} viewDetails={() => { setQuickView(null); view(quickView); }} />}
    </div>
    </QuickViewContext.Provider>
  );
}
