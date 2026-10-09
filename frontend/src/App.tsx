import { useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Page = "home" | "listings" | "details" | "saved" | "about";
type Sort = "recent" | "low" | "high";

type Listing = {
  id: number;
  title: string;
  address: string;
  area: string;
  price: number;
  totalRent: number;
  beds: number;
  baths: number;
  type: "Lease" | "Sublet";
  start: string;
  end: string;
  length: number;
  furnished: boolean;
  amenities: string[];
  utilities: string[];
  image: string;
  source: string;
  updated: string;
  description: string;
  lat: number;
  lng: number;
};

const photos = [
  "https://images.unsplash.com/photo-1631510390389-c1e4fb20ff31?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1665249934445-1de680641f50?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1613575831056-0acd5da8f085?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1738168279272-c08d6dd22002?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1738168246881-40f35f8aba0a?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1661796428215-04fc2830aae6?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1693382464372-fad822e7b38c?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1667584523543-d1d9cc828a15?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1507149833265-60c372daea22?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1663811397207-418a92396ad5?auto=format&fit=crop&w=1000&q=82",
  "https://images.unsplash.com/photo-1631510390389-c1e4fb20ff31?auto=format&fit=crop&w=1000&q=82",
];

const rawListings = [
  ["Sunlit Collegetown Apartment", "312 College Avenue", "Collegetown", 1250, 3750, 3, 2, "Lease", true],
  ["Modern Studio Near the Commons", "118 East State Street", "Downtown", 1480, 1480, 1, 1, "Lease", true],
  ["North Campus Garden Flat", "24 Thurston Avenue", "North Campus", 980, 2940, 3, 1, "Sublet", false],
  ["Quiet West Campus Townhome", "405 Stewart Avenue", "West Campus", 1150, 4600, 4, 2, "Lease", false],
  ["South Hill Two Bedroom", "212 Hudson Street", "South Campus", 1050, 2100, 2, 1, "Lease", true],
  ["The Cascadilla Loft", "16 Cascadilla Street", "Downtown", 1725, 3450, 2, 2, "Sublet", true],
  ["Maplewood Corner Apartment", "88 Maple Avenue", "South Campus", 895, 3580, 4, 2, "Lease", false],
  ["College Avenue Brownstone", "414 College Avenue", "Collegetown", 1390, 4170, 3, 2, "Lease", true],
  ["Fall Creek Sunny One Bedroom", "509 North Aurora Street", "Downtown", 1125, 1125, 1, 1, "Lease", false],
  ["Thurston House Share", "210 Thurston Avenue", "North Campus", 925, 4625, 5, 2, "Sublet", true],
  ["West End Carriage House", "302 West Seneca Street", "Downtown", 1320, 2640, 2, 1, "Lease", false],
  ["Campus View Apartment", "109 Dryden Road", "Collegetown", 1580, 3160, 2, 2, "Lease", true],
  ["Stewart Avenue Summer Sublet", "705 Stewart Avenue", "West Campus", 775, 2325, 3, 1, "Sublet", true],
  ["Belle Sherman Retreat", "930 Mitchell Street", "South Campus", 1025, 4100, 4, 2, "Lease", false],
  ["Commons Micro Studio", "137 East State Street", "Downtown", 950, 950, 1, 1, "Sublet", true],
] as const;

const listingSources = ["College Pads", "IthacaRents.com", "Craigslist Ithaca", "Apartments.com", "Modern Living Rentals", "CSP Management"];
const listingCoordinates = [
  [42.4407, -76.4859],
  [42.4391, -76.4971],
  [42.4532, -76.4807],
  [42.4467, -76.4898],
  [42.4353, -76.4948],
  [42.4398, -76.5003],
  [42.4337, -76.4738],
  [42.4419, -76.4861],
  [42.4448, -76.4953],
  [42.4537, -76.4815],
  [42.4405, -76.5032],
  [42.4422, -76.4851],
  [42.4486, -76.4894],
  [42.4328, -76.4765],
  [42.4392, -76.4962],
] as const;

const listings: Listing[] = rawListings.map((l, index) => ({
  id: index + 1,
  title: l[0],
  address: l[1],
  area: l[2],
  price: l[3],
  totalRent: l[4],
  beds: l[5],
  baths: l[6],
  type: l[7] as "Lease" | "Sublet",
  start: index % 4 === 2 ? "Jun 2026" : "Aug 2026",
  end: index % 4 === 2 ? "Aug 2026" : "May 2027",
  length: index % 4 === 2 ? 3 : index % 3 === 0 ? 9 : 12,
  furnished: l[8],
  amenities: [
    ...(l[8] ? ["Furnished"] : []),
    ...(index % 2 === 0 ? ["In-unit W/D"] : ["On-site Laundry"]),
    ...(index % 3 !== 2 ? ["Heating"] : []),
    ...(index % 4 !== 1 ? ["A/C"] : []),
    ...(index % 3 !== 1 ? ["Near Bus Stop"] : []),
    ...(index % 4 === 0 ? ["Parking"] : []),
    ...(index % 5 === 2 ? ["Gym"] : []),
    ...(index % 5 === 0 ? ["Pet-Friendly"] : []),
    ...(index % 3 === 0 ? ["Dishwasher"] : []),
  ],
  utilities: [
    ...(index % 2 === 0 ? ["Water Included"] : []),
    ...(index % 3 === 0 ? ["Electricity Included"] : []),
    ...(index % 2 === 1 ? ["Wi-Fi Included"] : []),
  ],
  image: photos[index % photos.length],
  source: listingSources[index % listingSources.length],
  updated: index < 5 ? "Updated 2 days ago" : `Updated ${index + 1} days ago`,
  description:
    "Review the listing details, lease dates, amenities, utilities, and original source before contacting the publisher.",
  lat: listingCoordinates[index][0],
  lng: listingCoordinates[index][1],
}));

const areas = ["North Campus", "South Campus", "West Campus", "Collegetown", "Downtown"];
const amenityOptions = ["In-unit W/D", "A/C", "Heating", "Parking", "Furnished", "Gym"];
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
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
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
  const startOptions = ["August", "January", "May", "Other"];
  const endOptions = ["December", "May", "August", "Other"];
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
              {startOptions.map((option) => <button type="button" className={draftStart === option ? "selected" : ""} key={option} onClick={() => setDraftStart(option)}>{option}</button>)}
            </fieldset>
            <fieldset>
              <legend>Move-out</legend>
              {endOptions.map((option) => <button type="button" className={draftEnd === option ? "selected" : ""} key={option} onClick={() => setDraftEnd(option)}>{option}</button>)}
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

function ListingCard({ listing, saved, onSave, onView }: { listing: Listing; saved: boolean; onSave: () => void; onView: () => void }) {
  const chips = [...listing.amenities, ...listing.utilities].slice(0, 3);
  const more = listing.amenities.length + listing.utilities.length - chips.length;
  const allAmenities = [...listing.amenities, ...listing.utilities];
  const [amenitiesPinned, setAmenitiesPinned] = useState(false);
  const [amenitiesHovered, setAmenitiesHovered] = useState(false);
  const amenitiesRef = useRef<HTMLDivElement>(null);
  const amenitiesVisible = amenitiesPinned || amenitiesHovered;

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
    <article className="listing-card">
      <div className="card-image">
        <img src={listing.image} alt={`Interior of ${listing.title}`} loading="lazy" />
        <span className="badge">{listing.type}</span>
        <SaveButton saved={saved} toggle={onSave} />
      </div>
      <div className="card-body">
        <div className="card-heading">
          <h3>{listing.title}</h3>
          <p><strong>${listing.price.toLocaleString()}</strong> / person / month</p>
        </div>
        <p className="location"><Icon name="pin" size={17} />{listing.address}</p>
        <div className="facts">
          <span><Icon name="bed" />{listing.beds} Beds</span>
          <span><Icon name="bath" />{listing.baths} Bath{listing.baths !== 1 ? "s" : ""}</span>
        </div>
        <p className="dates"><Icon name="calendar" size={18} />{listing.start} – {listing.end} ({listing.length} mo.)</p>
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
          <button onClick={onView}>View details <Icon name="arrow" size={18} /></button>
        </div>
      </div>
    </article>
  );
}

function Home({ navigate, view, saved, toggle }: { navigate: (p: Page) => void; view: (l: Listing) => void; saved: Set<number>; toggle: (id: number) => void }) {
  const [location, setLocation] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const [moveOut, setMoveOut] = useState("");
  const [budget, setBudget] = useState("");
  return (
    <main>
      <section className="hero" aria-labelledby="hero-title" aria-describedby="hero-image-description">
        <span id="hero-image-description" className="sr-only">A bright, upscale apartment living room with large windows, plants, lounge chairs, and warm natural light.</span>
        <div className="hero-inner">
          <div className="hero-copy">
            <h1 id="hero-title">Find off&#8209;campus housing that fits <em>your needs.</em></h1>
            <p>Search Ithaca rentals and sublets near Cornell by price, lease dates, area, and amenities.</p>
            <div className="hero-actions">
              <Button onClick={() => navigate("listings")}>Find housing <Icon name="arrow" /></Button>
            </div>
          </div>
        </div>
        <form className="quick-search" onSubmit={(e) => { e.preventDefault(); navigate("listings"); }}>
          <QuickSelect label="Area" placeholder="Choose area" value={location} options={areas} onChange={setLocation} />
          <LeaseDateSelect moveIn={moveIn} moveOut={moveOut} onMoveIn={setMoveIn} onMoveOut={setMoveOut} />
          <QuickSelect label="Budget" placeholder="Choose budget" value={budget} options={["Under $1,000", "$1,000–$1,999", "$2,000+"]} onChange={setBudget} />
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
        <div className="section-row"><div><h2>New listings</h2></div><button onClick={() => navigate("listings")}>View all listings <Icon name="arrow" /></button></div>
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
  leaseLengths: string[];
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
  leaseLengths: [],
  areas: [],
  types: [],
  amenities: [],
  utilities: [],
};

function bucketBedroom(count: number) {
  return count >= 4 ? "4+" : String(count);
}

function bucketBathroom(count: number) {
  return count >= 3 ? "3+" : String(count);
}

function bucketLeaseLength(months: number) {
  if (months <= 6) return "≤6";
  if (months === 9) return "9";
  if (months === 12) return "12";
  return "12+";
}

function monthLabel(value: string) {
  return value.split(" ")[0];
}

function bucketMonth(value: string, standardMonths: string[]) {
  const month = monthLabel(value);
  return standardMonths.includes(month) ? month : "Other";
}

function hasUtility(listing: Listing, option: string) {
  return listing.utilities.some((utility) => utility.toLowerCase().includes(option.toLowerCase()));
}

function CheckboxGroup({ title, options, selected, toggle }: { title: string; options: string[]; selected: string[]; toggle: (v: string) => void }) {
  return <fieldset><legend>{title}</legend>{options.map((o) => <label className="check-row" key={o}><input type="checkbox" checked={selected.includes(o)} onChange={() => toggle(o)} /><span className="box"><Icon name="check" size={14} /></span>{o}</label>)}</fieldset>;
}

function ListingsPage({ saved, toggle, view }: { saved: Set<number>; toggle: (id: number) => void; view: (l: Listing) => void }) {
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [sort, setSort] = useState<Sort>("recent");
  const [page, setPage] = useState(1);
  const [mobileFilters, setMobileFilters] = useState(false);
  const update = (key: keyof FilterState, value: string) => {
    setFilters((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value] }));
    setPage(1);
  };
  const active = Object.values(filters).flat();
  const results = useMemo(() => {
    const filtered = listings.filter((l) => {
      const priceOk = !filters.prices.length || filters.prices.some((p) => p === "Under $1,000" ? l.price < 1000 : p === "$1,000–$1,999" ? l.price >= 1000 && l.price < 2000 : l.price >= 2000);
      const bedroomOk = !filters.bedrooms.length || filters.bedrooms.includes(bucketBedroom(l.beds));
      const bathroomOk = !filters.bathrooms.length || filters.bathrooms.includes(bucketBathroom(l.baths));
      const startOk = !filters.leaseStarts.length || filters.leaseStarts.includes(bucketMonth(l.start, ["Aug", "Jan", "May"]));
      const endOk = !filters.leaseEnds.length || filters.leaseEnds.includes(bucketMonth(l.end, ["Dec", "May", "Aug"]));
      return priceOk && bedroomOk && bathroomOk && startOk && endOk && (!filters.areas.length || filters.areas.includes(l.area)) && (!filters.types.length || filters.types.includes(l.type));
    });
    const preferenceScore = (listing: Listing) =>
      filters.leaseLengths.reduce((score, value) => score + Number(bucketLeaseLength(listing.length) === value), 0) +
      filters.amenities.reduce((score, value) => score + Number(listing.amenities.includes(value)), 0) +
      filters.utilities.reduce((score, value) => score + Number(hasUtility(listing, value)), 0);
    return [...filtered].sort((a, b) => {
      const scoreDifference = preferenceScore(b) - preferenceScore(a);
      if (scoreDifference !== 0) return scoreDifference;
      if (sort === "low") return a.price - b.price;
      if (sort === "high") return b.price - a.price;
      return a.id - b.id;
    });
  }, [filters, sort]);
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
          <div className="filter-title"><div><h2>Filters</h2><small>Hard filters remove listings</small></div>{active.length > 0 && <button onClick={() => { setFilters(emptyFilters); setPage(1); }}>Clear all</button>}</div>
          <div className="filter-section-label"><span>Hard filters</span><small>Must match</small></div>
          <CheckboxGroup title="Price per person" options={["Under $1,000", "$1,000–$1,999", "$2,000+"]} selected={filters.prices} toggle={(v) => update("prices", v)} />
          <CheckboxGroup title="Bedrooms" options={["1", "2", "3", "4+"]} selected={filters.bedrooms} toggle={(v) => update("bedrooms", v)} />
          <CheckboxGroup title="Bathrooms" options={["1", "2", "3+"]} selected={filters.bathrooms} toggle={(v) => update("bathrooms", v)} />
          <CheckboxGroup title="Lease starts" options={["Aug", "Jan", "May", "Other"]} selected={filters.leaseStarts} toggle={(v) => update("leaseStarts", v)} />
          <CheckboxGroup title="Lease ends" options={["Dec", "May", "Aug", "Other"]} selected={filters.leaseEnds} toggle={(v) => update("leaseEnds", v)} />
          <CheckboxGroup title="Preferred area" options={areas} selected={filters.areas} toggle={(v) => update("areas", v)} />
          <CheckboxGroup title="Rental type" options={["Lease", "Sublet"]} selected={filters.types} toggle={(v) => update("types", v)} />
          <div className="filter-section-label preference-label"><span>Preferences</span><small>Rank higher when matched</small></div>
          <CheckboxGroup title="Lease length" options={["≤6", "9", "12", "12+"]} selected={filters.leaseLengths} toggle={(v) => update("leaseLengths", v)} />
          <CheckboxGroup title="Amenities" options={amenityOptions} selected={filters.amenities} toggle={(v) => update("amenities", v)} />
          <CheckboxGroup title="Covered utilities" options={utilityOptions} selected={filters.utilities} toggle={(v) => update("utilities", v)} />
          <Button className="apply-mobile" onClick={() => setMobileFilters(false)}>Show {results.length} listings</Button>
        </aside>
        <section className="results-content">
          <div className="results-meta">
            <p><strong>{results.length} listings</strong> match your search</p>
            {active.length > 0 && <div className="active-chips">{active.map((a) => <button key={a} onClick={() => { const key = (Object.keys(filters) as (keyof FilterState)[]).find((k) => filters[k].includes(a)); if (key) update(key, a); }}>{a} <span>×</span></button>)}</div>}
          </div>
          {pageItems.length ? <div className="results-grid">{pageItems.map((l) => <ListingCard key={l.id} listing={l} saved={saved.has(l.id)} onSave={() => toggle(l.id)} onView={() => view(l)} />)}</div> : <EmptyState title="No listings match your search" text="Some of your requirements may be too restrictive. Try removing one or two filters to see more homes." action="Clear all filters" onAction={() => setFilters(emptyFilters)} />}
          {pages > 1 && <nav className="pagination" aria-label="Pagination"><button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>{Array.from({ length: pages }, (_, i) => i + 1).map((p) => <button className={p === page ? "current" : ""} onClick={() => setPage(p)} key={p}>{p}</button>)}<button disabled={page === pages} onClick={() => setPage(page + 1)}>Next</button><span>Showing {(page - 1) * 12 + 1}–{Math.min(page * 12, results.length)} of {results.length}</span></nav>}
        </section>
      </div>
    </main>
  );
}

function EmptyState({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) {
  return <div className="empty-state"><div className="empty-house"><span></span></div><h2>{title}</h2><p>{text}</p><Button onClick={onAction}>{action}</Button></div>;
}

function ListingMap({ listing }: { listing: Listing }) {
  const center: [number, number] = [listing.lat, listing.lng];
  return (
    <div className="map-card">
      <MapContainer center={center} zoom={15} scrollWheelZoom={false} className="leaflet-map" zoomControl={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker center={center} radius={10} pathOptions={{ color: "#6f2d32", fillColor: "#6f2d32", fillOpacity: 0.9, weight: 3 }}>
          <Popup>
            <strong>{listing.title}</strong><br />
            {listing.address}<br />
            {listing.area}
          </Popup>
        </CircleMarker>
      </MapContainer>
      <span className="map-label"><Icon name="pin" />{listing.area}</span>
    </div>
  );
}

function Details({ listing, saved, toggle, back }: { listing: Listing; saved: boolean; toggle: () => void; back: () => void }) {
  const detailAmenities = [...new Set([...listing.amenities, "Heating", "Bike Storage"])];
  return (
    <main className="detail-page">
      <button className="back-link" onClick={back}>← Back to listings</button>
      <section className="gallery">
        <img className="gallery-main" src={listing.image} alt={`${listing.title} living space`} />
        <img src={photos[(listing.id + 2) % photos.length]} alt="Additional apartment interior" />
        <img src={photos[(listing.id + 5) % photos.length]} alt="Additional apartment room" />
        <button><Icon name="image" /> View all photos</button>
      </section>
      <div className="detail-layout">
        <article className="detail-main">
          <div className="detail-heading"><div><span className="badge inline">{listing.type}</span><span className="updated">{listing.updated}</span><h1>{listing.title}</h1><p><Icon name="pin" size={18} />{listing.address}, Ithaca, NY</p></div><SaveButton saved={saved} toggle={toggle} label /></div>
          <div className="detail-facts"><div><strong>${listing.price.toLocaleString()}</strong><span>per person / month</span></div><div><strong>{listing.beds}</strong><span>bedrooms</span></div><div><strong>{listing.baths}</strong><span>bathrooms</span></div><div><strong>{listing.length} mo.</strong><span>lease length</span></div></div>
          <section className="detail-section"><h2>About this home</h2><p>{listing.description}</p></section>
          <section className="detail-section"><h2>Amenities</h2><div className="amenity-list">{detailAmenities.map((a) => <span key={a}><Icon name={amenityIcon(a)} />{a}</span>)}</div></section>
          <section className="detail-section"><h2>Utilities covered</h2><div className="amenity-list">{listing.utilities.map((a) => <span key={a}><Icon name={amenityIcon(a)} />{a}</span>)}</div></section>
          <section className="detail-section"><h2>Location</h2><ListingMap listing={listing} /></section>
        </article>
        <aside className="source-card">
          <span className="eyebrow">Listing details</span>
          <h2>Interested in this home?</h2>
          <p>Continue to the original listing to confirm availability, ask questions, or apply.</p>
          <dl><div><dt>Lease dates</dt><dd>{listing.start} – {listing.end}</dd></div><div><dt>Total monthly rent</dt><dd>${listing.totalRent.toLocaleString()}</dd></div><div><dt>Furnished</dt><dd>{listing.furnished ? "Yes" : "Not specified"}</dd></div><div><dt>Original source</dt><dd>{listing.source}</dd></div></dl>
          <a className="btn btn-primary" href="https://www.cornelloffcampus.com/" target="_blank" rel="noreferrer">View original listing <Icon name="arrow" /></a>
          <small>Opens in a new tab. Always verify listing details directly with the source.</small>
        </aside>
      </div>
    </main>
  );
}

function SavedPage({ savedListings, toggle, view, browse }: { savedListings: Listing[]; toggle: (id: number) => void; view: (l: Listing) => void; browse: () => void }) {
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
  return <footer><div><Logo onClick={() => navigate("home")} /><p>Off-campus rental and sublet listings for Ithaca.</p></div><div><strong>Explore</strong><button onClick={() => navigate("listings")}>Listings</button><button onClick={() => navigate("saved")}>Saved</button><button onClick={() => navigate("about")}>About</button></div><div><strong>Listings</strong><p>Verify price, availability, lease terms, and fees with the original publisher.</p></div><small>© 2026 Ithaca Rental Finder</small></footer>;
}

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [route, detailId] = hash.split("/");
  const page = ["home", "listings", "details", "saved", "about"].includes(route) ? route as Page : "home";
  const listing = page === "details" ? listings.find((item) => item.id === Number(detailId)) ?? listings[0] : listings[0];
  return { page, listing };
}

function routeFor(page: Page, listing?: Listing) {
  return page === "details" ? `#/details/${listing?.id ?? listings[0].id}` : `#/${page}`;
}

export default function App() {
  const initialRoute = readRoute();
  const [page, setPage] = useState<Page>(initialRoute.page);
  const [selected, setSelected] = useState<Listing>(initialRoute.listing);
  const [saved, setSaved] = useState<Set<number>>(new Set([2]));
  const [previousPage, setPreviousPage] = useState<Page>("listings");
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
  const view = (l: Listing) => {
    setPreviousPage(page === "saved" ? "saved" : "listings");
    setSelected(l);
    setPage("details");
    window.location.hash = routeFor("details", l);
    window.scrollTo(0, 0);
  };
  const toggle = (id: number) => setSaved((current) => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; });
  return (
    <div className="app">
      <Nav page={page} navigate={navigate} savedCount={saved.size} />
      {page === "home" && <Home navigate={navigate} view={view} saved={saved} toggle={toggle} />}
      {page === "listings" && <ListingsPage saved={saved} toggle={toggle} view={view} />}
      {page === "details" && <Details listing={selected} saved={saved.has(selected.id)} toggle={() => toggle(selected.id)} back={() => navigate(previousPage)} />}
      {page === "saved" && <SavedPage savedListings={listings.filter((l) => saved.has(l.id))} toggle={toggle} view={view} browse={() => navigate("listings")} />}
      {page === "about" && <About browse={() => navigate("listings")} />}
      <Footer navigate={navigate} />
    </div>
  );
}
