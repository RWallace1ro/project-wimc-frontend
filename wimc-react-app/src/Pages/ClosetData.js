import { logAppEvent } from '../utils/analytics';
import React, { useState, useEffect, useCallback } from "react";
import ClosetSectionCard from "../components/ClosetSectionCard/ClosetSectionCard";
import ClosetSectionModal from "../components/ClosetSectionModal/ClosetSectionModal";
import DonateBin from "../components/DonateBin/DonateBin";
import WishList from "../components/WishList/WishList";
import ShoppingList from "../components/ShoppingList/ShoppingList";
import AddClothingModal from "../components/AddClothingModal/AddClothingModal";
import { fetchImagesByTag, fetchVideosByTag } from "../utils/CloudinaryAPI";
import VideoBin from "../components/VideoBin/VideoBin";
import { ProGate, useTier } from "../context/TierContext";
import { FREE_PHOTO_LIMIT, countClosetPhotos } from "../utils/freeLimit";
import OutfitPreviewPanel from "../components/OutfitPreviewPanel/OutfitPreviewPanel";
import AddClothingTrigger from "../components/AddClothingTrigger/AddClothingTrigger";
import OutfitPlanner from "../components/OutfitPlanner/OutfitPlanner";
import TravelPackPanel from "../components/TravelPackPanel/TravelPackPanel";
import TryOnStudio from "../components/TryOnStudio/TryOnStudio";
import BackgroundPicker from "../components/BackgroundPicker/BackgroundPicker";
import ClosetSearch from "../components/ClosetSearch/ClosetSearch";
import { useBackground } from "../context/BackgroundContext";
import { getSubSections } from "../utils/closetSubsections";
import { CLOSET_INTERIOR_BACKDROP_VALUE } from "../utils/backgroundPresets";
import ClosetInteriorBackdrop from "../components/common/ClosetInteriorBackdrop";
import "./ClosetData.css";

import dressesSkirtsImg from "../assets/images/dresses-skirts.jpg";
import dressShirtsSuitsImg from "../assets/images/dress-shirts-suits.jpg";
import shoesSneakersImg from "../assets/images/shoes-sneakers.jpg";
import pantsJeansImg from "../assets/images/pants-jeans.jpg";
import topsImg from "../assets/images/tops.jpg";
import bagsAccessoriesImg from "../assets/images/bags-accessories.jpg";
import jacketsCoatsImg from "../assets/images/jackets-coats.jpg";
import blazersImg from "../assets/images/blazers.jpg";

function getSectionTagToDisplayName() {
  return {
    "dresses-skirts": "Dresses/Skirts",
    "dress-shirts-suits": "Dress Shirts/Suits",
    "shoes-sneakers": "Shoes/Sneakers",
    "pants-jeans": "Pants/Jeans",
    tops: "Tops",
    "bags-accessories": "Bags/Accessories",
    "jackets-coats": "Jackets/Coats",
    blazers: "Blazers",
  };
}

// Unisex closet: 8 fixed categories, always the same for everyone — no more
// gender-based tag prefix or category swap. Dresses/Skirts and Dress
// Shirts/Suits are both permanent, always-visible categories now. Blazers is
// its own standalone card (not a Jackets/Coats sub-section) so the grid ends
// on a full, centered last row instead of one lone odd card.
function getClosetSections() {
  return [
    { name: "dresses-skirts",    tag: "dresses-skirts",       placeholderUrl: dressesSkirtsImg },
    { name: "dress-shirts-suits", tag: "dress-shirts-suits",  placeholderUrl: dressShirtsSuitsImg },
    { name: "shoes-sneakers",    tag: "shoes-sneakers",       placeholderUrl: shoesSneakersImg },
    { name: "pants-jeans",       tag: "pants-jeans",          placeholderUrl: pantsJeansImg },
    { name: "tops",              tag: "tops",                 placeholderUrl: topsImg },
    { name: "bags-accessories",  tag: "bags-accessories",     placeholderUrl: bagsAccessoriesImg },
    { name: "jackets-coats",     tag: "jackets-coats",        placeholderUrl: jacketsCoatsImg },
    { name: "blazers",           tag: "blazers",              placeholderUrl: blazersImg },
  ];
}

// Map a section tag back to its display label
function tagToDisplayName(tag) {
  if (!tag) return "";
  const names = getSectionTagToDisplayName();
  return names[tag] || tag;
}

const COLOR_PREFIX = "color:";

function getPageBgStyle(bgValue) {
  if (!bgValue) return {};
  // Rendered as a real layered component (see <ClosetInteriorBackdrop>
  // below), not a flat CSS background. .closet-data-page has its own
  // hardcoded fallback background-image (the "Ivory Wave" photo) baked
  // into the CSS class itself as the default-before-customization look —
  // an empty style object here does NOT override that class-level rule,
  // so the fixed backdrop would render correctly but stay hidden behind
  // it. Explicitly clearing backgroundImage via inline style beats the
  // class rule and lets the component underneath actually show.
  if (bgValue === CLOSET_INTERIOR_BACKDROP_VALUE) {
    return { backgroundImage: "none", backgroundColor: "transparent" };
  }
  if (bgValue.startsWith(COLOR_PREFIX)) {
    return {
      backgroundColor: bgValue.replace(COLOR_PREFIX, ""),
      backgroundImage: "none",
    };
  }
  return {
    backgroundImage: `url(${bgValue})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
  };
}

const PAGE_BG_KEY = "closet-page";

function ClosetData({
  selectedTab,
  isLoggedIn,
  userData,
  onUserUpdate,
  onRegisterOpenSection,
  onClearTab,
}) {
  const { backgrounds } = useBackground();

  const pageBg = backgrounds[PAGE_BG_KEY] || null; // eslint-disable-line no-unused-vars

  const [previewSelection, setPreviewSelection] = useState([]);
  const [closetItems, setClosetItems] = useState([]);
  const [sectionVideos, setSectionVideos] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  // Every upload made this session, not just the latest — a single-slot
  // "most recent upload" got silently overwritten by the next upload before
  // the section modal/card had necessarily processed it, so of a 43-item
  // batch only the very last one ever showed up without a full page refresh.
  const [recentUploads, setRecentUploads] = useState([]); // [{tag, url, mediaType, ts}]
  const [addCategory, setAddCategory] = useState(null); // category for AddClothingModal
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isTryOnOpen, setIsTryOnOpen] = useState(false);
  const [tryOnImageUrl, setTryOnImageUrl] = useState(null);
  const [tryOnSection, setTryOnSection] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Search → panel routing
  const [previewIncoming,  setPreviewIncoming]  = useState(null);
  const [plannerIncoming,  setPlannerIncoming]  = useState(null);
  const [packIncoming,     setPackIncoming]     = useState(null);
  const [donateIncoming,   setDonateIncoming]   = useState(null);

  const handleApplyItems = (items, target) => {
    const payload = { items, ts: Date.now() };
    if (target === "preview") setPreviewIncoming(payload);
    if (target === "planner") setPlannerIncoming(payload);
    if (target === "pack")    setPackIncoming(payload);
    if (target === "donate")  setDonateIncoming(payload);
  };

  const [isBgPickerOpen, setIsBgPickerOpen] = useState(false);
  const [bgPickerSection, setBgPickerSection] = useState(null);
  const [weekPlan, setWeekPlan] = useState({
    Monday: [],
    Tuesday: [],
    Wednesday: [],
    Thursday: [],
    Friday: [],
    Saturday: [],
    Sunday: [],
  });

  const { requirePro, isPro } = useTier();

  // Closet is unisex now — no more gender toggle or gender-derived tag prefix.
  const closetSections = getClosetSections();
  const sectionTagToDisplayName = getSectionTagToDisplayName();

  const fetchSectionItems = async (tag) => {
    setIsLoading(true);
    setError(null);
    try {
      const [imgs, vids] = await Promise.all([
        fetchImagesByTag(tag),
        fetchVideosByTag(tag),
      ]);
      setClosetItems(imgs || []);
      setSectionVideos(vids || []);
    } catch {
      setError("Failed to load closet items.");
    } finally {
      setIsLoading(false);
    }
  };

  const openSection = useCallback((tag) => {
    setSelectedSection(tag);
    setIsModalOpen(true);
    fetchSectionItems(tag);
  }, []);

  useEffect(() => {
    if (typeof onRegisterOpenSection === "function")
      onRegisterOpenSection(openSection);
  }, [onRegisterOpenSection, openSection]);

  // Pinned card-cover images are read from localStorage below, but on a
  // device's first load that read can happen before hydrateFromFirestore()
  // finishes pulling the account's synced pins down from Firestore — with
  // nothing forcing a re-render afterward, the cards would be stuck showing
  // "unpinned" until some unrelated state change happened to re-render this
  // page. Bumping this counter on "wimc-hydrated" forces the cards to
  // re-read localStorage once the real synced value has actually arrived.
  const [pinnedRefresh, setPinnedRefresh] = useState(0);
  useEffect(() => {
    const onHydrated = () => setPinnedRefresh((n) => n + 1);
    window.addEventListener("wimc-hydrated", onHydrated);
    return () => window.removeEventListener("wimc-hydrated", onHydrated);
  }, []);

  // Purge items deleted elsewhere (Donate Bin's "Confirm removed from
  // closet") from this page's own closetItems — it's passed to Donate Bin
  // as its picker source, so a stale entry here could let a deleted photo
  // be re-added to a new donation set.
  useEffect(() => {
    const onRemoved = (e) => {
      const urls = e.detail?.urls;
      if (!Array.isArray(urls) || !urls.length) return;
      const removedSet = new Set(urls);
      setClosetItems((prev) => prev.filter((u) => !removedSet.has(u)));
    };
    window.addEventListener("wimc:closet-items-removed", onRemoved);
    return () => window.removeEventListener("wimc:closet-items-removed", onRemoved);
  }, []);

  useEffect(() => {
    if (isLoggedIn && selectedTab) {
      fetchSectionItems(selectedTab);
      setSelectedSection(selectedTab);
      setIsModalOpen(true);
    }
  }, [isLoggedIn, selectedTab]);

  // Add from inside an open section card: keep the card OPEN underneath so
  // the user sees the new item appear in the grid without reopening it.
  // selectedSection is left untouched (it may differ from the sub-section tag).
  // Free accounts are capped at FREE_PHOTO_LIMIT closet photos (soft limit —
  // see utils/freeLimit.js). Every "add an item" entry point goes through this.
  // Unlocked / subscribed accounts skip the check entirely.
  const requestAdd = async (open) => {
    if (isPro) { open(); return; }
    const count = await countClosetPhotos(getClosetSections().map((s) => s.tag));
    if (count >= FREE_PHOTO_LIMIT) {
      requirePro(`Adding more than ${FREE_PHOTO_LIMIT} photos`);
      return;
    }
    open();
  };
  const openAddForSection = (tag) => requestAdd(() => {
    setAddCategory(tag);
    setIsAddModalOpen(true);
  });
  const handleCardClick = (section) => {
    setSelectedSection(section);
    setIsModalOpen(true);
  };
  const handleModalClose = () => {
    setIsModalOpen(false);
    setSelectedSection(null);
    onClearTab?.();
  };
  const resetModals = () => {
    setIsModalOpen(false);
    setIsAddModalOpen(false);
    setSelectedSection(null);
  };

  const handleAddClothing = (item) => {
    if (item?.mediaType === "video") {
      setSectionVideos((prev) => [...prev, item]);
    } else {
      const url = item?.mediaThumb || item?.mediaUrl || item?.imageUrl || item;
      if (url) setClosetItems((prev) => [...prev, url]);
    }
    // Tell the section modal/cards about the new item so it appears
    // immediately (Cloudinary's tag-list CDN cache can lag for ~1 minute).
    // Appended, not overwritten — uploading several items in a row must not
    // lose track of anything but the last one.
    {
      const url = item?.mediaUrl || item?.imageUrl || item?.mediaThumb;
      const tag = (item?.category || "").trim().toLowerCase();
      if (url && tag) {
        setRecentUploads((prev) => [...prev, { tag, url, mediaType: item?.mediaType || "image", ts: Date.now() }]);
      }
    }
    logAppEvent("add_clothing_item", {
      media_type: item?.mediaType || "image",
      category: item?.category || "unknown",
    });
    setIsAddModalOpen(false);
    setAddCategory(null);
  };

  const handleTryOnFromCard = (section) => {
    if (!requirePro("Try-On Studio")) return; // Pro feature
    setTryOnImageUrl(closetItems.find((url) => url.includes(section)) || null);
    setTryOnSection(section);
    setIsTryOnOpen(true);
  };

  // Default for new users (nothing chosen yet) is the real Closet Interior
  // backdrop, not the CSS class's Ivory Wave fallback image — an explicit
  // user pick always wins over this default.
  const effectivePageBg = backgrounds[PAGE_BG_KEY] || CLOSET_INTERIOR_BACKDROP_VALUE;

  return (
    <main
      className="closet-data-page"
      style={getPageBgStyle(effectivePageBg)}
    >
      {effectivePageBg === CLOSET_INTERIOR_BACKDROP_VALUE && (
        <ClosetInteriorBackdrop fixed />
      )}
      <header className="closet-data__header-actions">
        <button
          className="add-clothing-button"
          onClick={() => setIsSearchOpen(true)}
        >
          <span className="search-icon-wiggle" aria-hidden="true">🔍</span> Search My Closet
        </button>
      </header>

      {error && <p className="error-message">{error}</p>}
      {isLoading && <p className="loading-message">Loading...</p>}

      <section className="closet-data">
        <aside className="closet-data__side-left">
          <AddClothingTrigger
            onOpen={() => requestAdd(() => {
              resetModals();
              setIsAddModalOpen(true);
            })}
          />
          <OutfitPreviewPanel onSelectionChange={setPreviewSelection} incomingItems={previewIncoming} />
          <aside className="closet-data__side-container">
            <ProGate feature="Outfit of the Day planner">
              <OutfitPlanner
                weekPlan={weekPlan}
                onChange={setWeekPlan}
                currentPreview={previewSelection}
                incomingItems={plannerIncoming}
                onSyncToTravelPack={(day, items) => setPackIncoming({ day, items })}
              />
            </ProGate>
            <ProGate feature="Travel Pack Planner">
              <TravelPackPanel
                currentPreview={previewSelection}
                incomingItems={packIncoming}
                onSyncToPlanner={(day, items) => {
                  setWeekPlan((prev) => {
                    const seen = new Set();
                    const uniq = [...(prev[day] || []), ...items].filter((it) => {
                      const key =
                        it.mediaUrl || it.imageUrl || JSON.stringify(it);
                      if (seen.has(key)) return false;
                      seen.add(key);
                      return true;
                    });
                    return { ...prev, [day]: uniq };
                  });
                }}
              />
            </ProGate>
          </aside>
        </aside>

        <div className="closet-data__cards-container">
          {closetSections.map((section) => {
            // Pinned card image takes priority; otherwise the card fetches its
            // own thumbnail by tag. Passing tag + undefined imageUrl triggers
            // that fetch.
            const pinnedCardUrl = (() => {
              void pinnedRefresh; // re-read once "wimc-hydrated" fires, see effect above
              try { return localStorage.getItem(`wimc_card_image_${section.tag}`) || null; } catch { return null; }
            })();
            // Most recent upload into THIS card's base tag or any of its
            // sub-sections (e.g. an item added to "Sweaters" still counts
            // as a new Tops upload — sub-section tags are bare slugs like
            // "sweaters", not prefixed with the card's own tag) — lets the
            // card's own thumbnail update live for every upload in a batch,
            // not just the very last one.
            const cardTags = new Set([
              section.tag,
              ...(getSubSections(section.tag) || []).map((s) => s.tag),
            ]);
            const latestUpload = [...recentUploads]
              .reverse()
              .find((u) => u.mediaType !== "video" && cardTags.has(u.tag));
            return (
              <ClosetSectionCard
                key={section.tag}
                sectionName={sectionTagToDisplayName[section.name]}
                tag={section.tag}
                imageUrl={pinnedCardUrl || undefined}
                latestUploadUrl={latestUpload?.url || null}
                placeholderUrl={section.placeholderUrl}
                onClick={() => handleCardClick(section.tag)}
                onAdd={() => requestAdd(() => {
                  resetModals();
                  setSelectedSection(section.tag);
                  setIsAddModalOpen(true);
                })}
                onTryOn={() => handleTryOnFromCard(section.tag)}
                onCustomizeBg={() => {
                  setBgPickerSection(section.tag);
                  setIsBgPickerOpen(true);
                }}
                sectionBackground={backgrounds[section.tag] || null}
              />
            );
          })}
        </div>

        <aside className="closet-data__side-right">
          <WishList />
          <ShoppingList />
          <ProGate feature="Video Bin">
            <VideoBin videos={sectionVideos} />
          </ProGate>
          <ProGate feature="Donate Bin">
            <DonateBin clothingItems={closetItems} incomingItems={donateIncoming} />
          </ProGate>
        </aside>

        <ClosetSectionModal
          isOpen={isModalOpen}
          sectionName={tagToDisplayName(selectedSection)}
          tag={selectedSection}
          placeholderUrl={topsImg}
          onClose={handleModalClose}
          onAddItem={openAddForSection}
          recentUploads={recentUploads}
          onSwitchSection={(tag) => setSelectedSection(tag)}
          allSections={closetSections.map((s) => ({
            label: sectionTagToDisplayName[s.name] || s.tag,
            tag: s.tag,
          }))}
        />
        <AddClothingModal
          isOpen={isAddModalOpen}
          onClose={() => { setIsAddModalOpen(false); setAddCategory(null); }}
          onClothingAdded={handleAddClothing}
          initialCategory={addCategory || selectedSection}
          sections={closetSections.flatMap((s) => {
            const label =
              sectionTagToDisplayName[s.name] || sectionTagToDisplayName[s.tag] || s.tag;
            // Each card is split into sub-sections — expose each as its own
            // upload target so items land in the right collection. The first
            // sub-section keeps the card's own tag.
            const subs = getSubSections(s.tag);
            if (subs) return subs.map((sub) => ({ value: sub.tag, label: sub.label }));
            return [{ value: s.tag, label }];
          })}
        />
      </section>

      <TryOnStudio
        isOpen={isTryOnOpen}
        onClose={() => setIsTryOnOpen(false)}
        initialImageUrl={tryOnImageUrl}
        initialSection={tryOnSection}
      />

      <BackgroundPicker
        isOpen={isBgPickerOpen}
        onClose={() => {
          setIsBgPickerOpen(false);
          setBgPickerSection(null);
        }}
        section={bgPickerSection}
      />

      <ClosetSearch
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSectionSelect={(tag) => openSection(tag)}
        onApplyItems={handleApplyItems}
      />
    </main>
  );
}

export default ClosetData;

// import React, { useState, useEffect, useCallback } from "react";
// import ClosetSectionCard from "../components/ClosetSectionCard/ClosetSectionCard";
// import ClosetSectionModal from "../components/ClosetSectionModal/ClosetSectionModal";
// import DonateBin from "../components/DonateBin/DonateBin";
// import WishList from "../components/WishList/WishList";
// import AddClothingModal from "../components/AddClothingModal/AddClothingModal";
// import { fetchImagesByTag, fetchVideosByTag } from "../utils/CloudinaryAPI";
// import VideoBin from "../components/VideoBin/VideoBin";
// import OutfitPreviewPanel from "../components/OutfitPreviewPanel/OutfitPreviewPanel";
// import OutfitPlanner from "../components/OutfitPlanner/OutfitPlanner";
// import TravelPackPanel from "../components/TravelPackPanel/TravelPackPanel";
// import TryOnStudio from "../components/TryOnStudio/TryOnStudio";
// import BackgroundPicker from "../components/BackgroundPicker/BackgroundPicker";
// import ClosetSearch from "../components/ClosetSearch/ClosetSearch";
// import { useBackground } from "../context/BackgroundContext";
// import "./ClosetData.css";

// import dressesSkirtsImg from "../assets/images/dresses-skirts.jpg";
// import shoesSneakersImg from "../assets/images/shoes-sneakers.jpg";
// import pantsJeansImg from "../assets/images/pants-jeans.jpg";
// import topsImg from "../assets/images/tops.jpg";
// import bagsAccessoriesImg from "../assets/images/bags-accessories.jpg";
// import jacketsCoatsImg from "../assets/images/jackets-coats.jpg";

// const sectionTagToDisplayName = {
//   "dresses-skirts": "Dresses/Skirts",
//   "shoes-sneakers": "Shoes/Sneakers",
//   "pants-jeans": "Pants/Jeans",
//   tops: "Tops",
//   "bags-accessories": "Bags/Accessories",
//   "jackets-coats": "Jackets/Coats",
// };

// const closetSections = [
//   {
//     name: "dresses-skirts",
//     tag: "dresses-skirts",
//     placeholderUrl: dressesSkirtsImg,
//   },
//   {
//     name: "shoes-sneakers",
//     tag: "shoes-sneakers",
//     placeholderUrl: shoesSneakersImg,
//   },
//   { name: "pants-jeans", tag: "pants-jeans", placeholderUrl: pantsJeansImg },
//   { name: "tops", tag: "tops", placeholderUrl: topsImg },
//   {
//     name: "bags-accessories",
//     tag: "bags-accessories",
//     placeholderUrl: bagsAccessoriesImg,
//   },
//   {
//     name: "jackets-coats",
//     tag: "jackets-coats",
//     placeholderUrl: jacketsCoatsImg,
//   },
// ];

// const COLOR_PREFIX = "color:";

// function getPageBgStyle(bgValue) {
//   if (!bgValue) return {};
//   if (bgValue.startsWith(COLOR_PREFIX)) {
//     return {
//       backgroundColor: bgValue.replace(COLOR_PREFIX, ""),
//       backgroundImage: "none",
//     };
//   }
//   return {
//     backgroundImage: `url(${bgValue})`,
//     backgroundSize: "cover",
//     backgroundPosition: "center",
//   };
// }

// const PAGE_BG_KEY = "closet-page";

// function ClosetData({
//   selectedTab,
//   isLoggedIn,
//   userData,
//   onUserUpdate,
//   onRegisterOpenSection,
//   onClearTab,
// }) {
//   const { getBackground, backgrounds } = useBackground();

//   const pageBg = backgrounds[PAGE_BG_KEY] || null;

//   const [previewSelection, setPreviewSelection] = useState([]);
//   const [closetItems, setClosetItems] = useState([]);
//   const [sectionVideos, setSectionVideos] = useState([]);
//   const [isModalOpen, setIsModalOpen] = useState(false);
//   const [selectedSection, setSelectedSection] = useState(null);
//   const [isAddModalOpen, setIsAddModalOpen] = useState(false);
//   const [error, setError] = useState(null);
//   const [isLoading, setIsLoading] = useState(false);
//   const [isTryOnOpen, setIsTryOnOpen] = useState(false);
//   const [tryOnImageUrl, setTryOnImageUrl] = useState(null);
//   const [tryOnSection, setTryOnSection] = useState(null);
//   const [isSearchOpen, setIsSearchOpen] = useState(false);
//   const [isBgPickerOpen, setIsBgPickerOpen] = useState(false);
//   const [bgPickerSection, setBgPickerSection] = useState(null);
//   const [weekPlan, setWeekPlan] = useState({
//     Monday: [],
//     Tuesday: [],
//     Wednesday: [],
//     Thursday: [],
//     Friday: [],
//     Saturday: [],
//     Sunday: [],
//   });

//   const fetchSectionItems = async (tag) => {
//     setIsLoading(true);
//     setError(null);
//     try {
//       const [imgs, vids] = await Promise.all([
//         fetchImagesByTag(tag),
//         fetchVideosByTag(tag),
//       ]);
//       setClosetItems(imgs || []);
//       setSectionVideos(vids || []);
//     } catch {
//       setError("Failed to load closet items.");
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   const openSection = useCallback((tag) => {
//     setSelectedSection(tag);
//     setIsModalOpen(true);
//     fetchSectionItems(tag);
//   }, []);

//   useEffect(() => {
//     if (typeof onRegisterOpenSection === "function")
//       onRegisterOpenSection(openSection);
//   }, [onRegisterOpenSection, openSection]);

//   useEffect(() => {
//     if (isLoggedIn && selectedTab) fetchSectionItems(selectedTab);
//   }, [isLoggedIn, selectedTab]);

//   const openAddForSection = (tag) => {
//     setIsModalOpen(false);
//     setSelectedSection(tag);
//     setIsAddModalOpen(true);
//   };
//   const handleCardClick = (section) => {
//     setSelectedSection(section);
//     setIsModalOpen(true);
//   };
//   const handleModalClose = () => {
//     setIsModalOpen(false);
//     setSelectedSection(null);
//     onClearTab?.();
//   };
//   const resetModals = () => {
//     setIsModalOpen(false);
//     setIsAddModalOpen(false);
//     setSelectedSection(null);
//   };

//   const handleAddClothing = (item) => {
//     if (item?.mediaType === "video") {
//       setSectionVideos((prev) => [...prev, item]);
//     } else {
//       const url = item?.mediaThumb || item?.mediaUrl || item?.imageUrl || item;
//       if (url) setClosetItems((prev) => [...prev, url]);
//     }
//     setIsAddModalOpen(false);
//   };

//   const handleTryOnFromCard = (section) => {
//     setTryOnImageUrl(closetItems.find((url) => url.includes(section)) || null);
//     setTryOnSection(section);
//     setIsTryOnOpen(true);
//   };

//   return (
//     <main
//       className="closet-data-page"
//       style={getPageBgStyle(backgrounds[PAGE_BG_KEY])}
//     >
//       <header className="closet-data__header-actions">
//         <button
//           className="add-clothing-button"
//           onClick={() => setIsSearchOpen(true)}
//         >
//           🔍 Search My Closet
//         </button>
//         <button
//           onClick={() => {
//             resetModals();
//             setIsAddModalOpen(true);
//           }}
//           className="add-clothing-button"
//         >
//           Add New Clothing Item
//         </button>
//       </header>

//       {error && <p className="error-message">{error}</p>}
//       {isLoading && <p className="loading-message">Loading...</p>}

//       <section className="closet-data">
//         <aside className="closet-data__side-left">
//           <OutfitPreviewPanel onSelectionChange={setPreviewSelection} />
//           <aside className="closet-data__side-container">
//             <OutfitPlanner
//               weekPlan={weekPlan}
//               onChange={setWeekPlan}
//               currentPreview={previewSelection}
//             />
//             <TravelPackPanel
//               currentPreview={previewSelection}
//               onSyncToPlanner={(day, items) => {
//                 setWeekPlan((prev) => {
//                   const seen = new Set();
//                   const uniq = [...(prev[day] || []), ...items].filter((it) => {
//                     const key =
//                       it.mediaUrl || it.imageUrl || JSON.stringify(it);
//                     if (seen.has(key)) return false;
//                     seen.add(key);
//                     return true;
//                   });
//                   return { ...prev, [day]: uniq };
//                 });
//               }}
//             />
//           </aside>
//           <DonateBin clothingItems={closetItems} />
//         </aside>

//         <div className="closet-data__cards-container">
//           {closetSections.map((section) => {
//             const imageUrl =
//               closetItems.length > 0
//                 ? closetItems.find((item) => item.includes(section.tag)) ||
//                   section.placeholderUrl
//                 : section.placeholderUrl;
//             return (
//               <ClosetSectionCard
//                 key={section.name}
//                 sectionName={sectionTagToDisplayName[section.name]}
//                 imageUrl={imageUrl}
//                 placeholderUrl={section.placeholderUrl}
//                 onClick={() => handleCardClick(section.tag)}
//                 onAdd={() => {
//                   resetModals();
//                   setSelectedSection(section.tag);
//                   setIsAddModalOpen(true);
//                 }}
//                 onTryOn={() => handleTryOnFromCard(section.tag)}
//                 onCustomizeBg={() => {
//                   setBgPickerSection(section.tag);
//                   setIsBgPickerOpen(true);
//                 }}
//                 sectionBackground={backgrounds[section.tag] || null}
//               />
//             );
//           })}
//         </div>

//         <aside className="closet-data__side-right">
//           <WishList />
//           <VideoBin videos={sectionVideos} />
//         </aside>

//         <ClosetSectionModal
//           isOpen={isModalOpen}
//           sectionName={selectedSection}
//           placeholderUrl={topsImg}
//           onClose={handleModalClose}
//           onAddItem={openAddForSection}
//         />
//         <AddClothingModal
//           isOpen={isAddModalOpen}
//           onClose={resetModals}
//           onClothingAdded={handleAddClothing}
//           initialCategory={selectedSection}
//         />
//       </section>

//       <TryOnStudio
//         isOpen={isTryOnOpen}
//         onClose={() => setIsTryOnOpen(false)}
//         initialImageUrl={tryOnImageUrl}
//         initialSection={tryOnSection}
//       />

//       <BackgroundPicker
//         isOpen={isBgPickerOpen}
//         onClose={() => {
//           setIsBgPickerOpen(false);
//           setBgPickerSection(null);
//         }}
//         section={bgPickerSection}
//       />

//       <ClosetSearch
//         isOpen={isSearchOpen}
//         onClose={() => setIsSearchOpen(false)}
//         onSectionSelect={(tag) => openSection(tag)}
//       />
//     </main>
//   );
// }

// export default ClosetData;
