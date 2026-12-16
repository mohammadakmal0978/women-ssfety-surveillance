import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  MessageCircle,
  Radio,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  INDIA_CENTER,
  INDIA_DEFAULT_ZOOM,
  INDIA_STATES_AND_UTS,
  KOLKATA_CENTER,
  KOLKATA_PRECISION_ZONES,
  KOLKATA_PRECISION_ZOOM,
  type IndianCityPoint,
  type IndianRegionType,
  type IndianStateOrUT,
  type KolkataPrecisionZone,
} from '../data/indiaGeography';
import { useIndiaPlaceAutocomplete } from '../hooks/useIndiaPlaceAutocomplete';
import { buildWhatsAppShareUrl, formatIstDateTime, useLanguage } from '../i18n/LanguageContext';
import type { PatrolUnit, PublicSosSummary, SafeZone } from '../types';

export interface SelectedMapLocation {
  lat: number;
  lng: number;
  label: string;
  address?: string;
  accuracyMeters?: number | null;
  stateName?: string;
  source: 'gps' | 'places' | 'state' | 'city';
  updatedAt: string;
}

interface IndiaGoogleMapPanelProps {
  patrolUnits?: PatrolUnit[];
  safeZones?: SafeZone[];
  activeAlerts?: PublicSosSummary[];
  onLocationChange?: (loc: SelectedMapLocation) => void;
  compact?: boolean;
}

interface CameraTarget {
  center: google.maps.LatLngLiteral;
  zoom: number;
  bounds?: google.maps.LatLngBounds | google.maps.LatLngBoundsLiteral | null;
  seq: number;
}

interface InfoPopupState {
  position: google.maps.LatLngLiteral;
  title: string;
  subtitle: string;
  badge?: string;
  lat: number;
  lng: number;
  stateCode?: string;
}

const MAP_ID = 'DEMO_MAP_ID';

function CameraController({ target }: { target: CameraTarget | null }) {
  const map = useMap();
  const lastSeqRef = useRef<number>(0);

  useEffect(() => {
    if (!map || !target || target.seq === lastSeqRef.current) return;
    lastSeqRef.current = target.seq;

    if (target.bounds) {
      map.fitBounds(target.bounds, 48);
    } else {
      map.panTo(target.center);
      map.setZoom(target.zoom);
    }
  }, [map, target]);

  return null;
}

function SelectablePinMarker({
  position,
  title,
  background,
  borderColor,
  glyphColor,
  glyphText,
  scale = 1,
  onSelect,
}: {
  position: google.maps.LatLngLiteral;
  title: string;
  background: string;
  borderColor: string;
  glyphColor: string;
  glyphText?: string;
  scale?: number;
  onSelect: (anchor: google.maps.marker.AdvancedMarkerElement | null) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <AdvancedMarker
      ref={markerRef}
      position={position}
      title={title}
      onClick={() => onSelect(marker)}
    >
      <Pin
        background={background}
        borderColor={borderColor}
        glyphColor={glyphColor}
        scale={scale}
      >
        {glyphText}
      </Pin>
    </AdvancedMarker>
  );
}

function IndiaMapWorkspace({
  patrolUnits = [],
  safeZones = [],
  activeAlerts = [],
  onLocationChange,
  compact = false,
}: IndiaGoogleMapPanelProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';
  const placesLib = useMapsLibrary('places');

  // Filter & selection state
  const [regionFilter, setRegionFilter] = useState<'all' | IndianRegionType>('all');
  const [stateSearch, setStateSearch] = useState('');
  const [selectedStateCode, setSelectedStateCode] = useState<string | null>(null);
  const [kolkataMode, setKolkataMode] = useState<boolean>(false);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid' | 'terrain'>('roadmap');
  const [showSafetyOverlay, setShowSafetyOverlay] = useState(true);

  // Places API (New) search across 4,000+ cities, towns, districts & landmarks
  const [placeQuery, setPlaceQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [placeFetchError, setPlaceFetchError] = useState('');
  const {
    suggestions,
    isLoading: isSearchingPlaces,
    error: autocompleteError,
    retry: retryAutocomplete,
    resetSession,
  } = useIndiaPlaceAutocomplete(placeQuery, isHi ? 'hi' : 'en');

  // Active pin & GPS state
  const [activeLocation, setActiveLocation] = useState<SelectedMapLocation>({
    lat: INDIA_CENTER.lat,
    lng: INDIA_CENTER.lng,
    label: isHi ? 'भारत (सभी 28 राज्य व 8 केंद्र शासित प्रदेश)' : 'India (28 States & 8 Union Territories)',
    source: 'state',
    updatedAt: new Date().toISOString(),
  });
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);
  const seqRef = useRef(1);

  // Live GPS tracking state
  const [gpsLoading, setGpsLoading] = useState(false);
  const [watchingGps, setWatchingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const watchIdRef = useRef<number | null>(null);

  // InfoWindow state
  const [popup, setPopup] = useState<InfoPopupState | null>(null);
  const [popupAnchor, setPopupAnchor] = useState<google.maps.marker.AdvancedMarkerElement | null>(
    null,
  );

  // Keep latest callback ref to avoid dependency loops
  const onLocationChangeRef = useRef(onLocationChange);
  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const emitLocation = useCallback((loc: SelectedMapLocation) => {
    setActiveLocation(loc);
    onLocationChangeRef.current?.(loc);
  }, []);

  const flyTo = useCallback(
    (
      center: google.maps.LatLngLiteral,
      zoom: number,
      bounds?: google.maps.LatLngBounds | null,
    ) => {
      seqRef.current += 1;
      setCameraTarget({ center, zoom, bounds: bounds ?? null, seq: seqRef.current });
    },
    [],
  );

  // Cleanup GPS watcher on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const selectedState: IndianStateOrUT | null = useMemo(
    () => INDIA_STATES_AND_UTS.find((s) => s.code === selectedStateCode) ?? null,
    [selectedStateCode],
  );

  const filteredRegions = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    return INDIA_STATES_AND_UTS.filter((item) => {
      if (regionFilter !== 'all' && item.type !== regionFilter) return false;
      if (!q) return true;
      const matchState =
        item.nameEn.toLowerCase().includes(q) ||
        item.nameHi.toLowerCase().includes(q) ||
        item.capital.toLowerCase().includes(q) ||
        item.code.toLowerCase() === q;
      const matchCity = item.cities.some(
        (c) => c.name.toLowerCase().includes(q) || c.nameHi.toLowerCase().includes(q),
      );
      return matchState || matchCity;
    });
  }, [regionFilter, stateSearch]);

  function handleResetAllIndia() {
    setSelectedStateCode(null);
    setKolkataMode(false);
    setPopup(null);
    setPopupAnchor(null);
    flyTo(INDIA_CENTER, INDIA_DEFAULT_ZOOM, null);
    emitLocation({
      lat: INDIA_CENTER.lat,
      lng: INDIA_CENTER.lng,
      label: isHi ? 'संपूर्ण भारत (28 राज्य व 8 UT)' : 'All India (28 States & 8 UTs)',
      source: 'state',
      updatedAt: new Date().toISOString(),
    });
  }

  function handleEnterKolkataPrecision() {
    setSelectedStateCode('WB');
    setKolkataMode(true);
    setPopup(null);
    setPopupAnchor(null);
    flyTo(KOLKATA_CENTER, KOLKATA_PRECISION_ZOOM, null);
    emitLocation({
      lat: KOLKATA_CENTER.lat,
      lng: KOLKATA_CENTER.lng,
      label: isHi ? 'कोलकाता सटीक मानचित्र (12 जोन)' : 'Kolkata Precision Map (12 Zones)',
      stateName: 'West Bengal',
      source: 'city',
      updatedAt: new Date().toISOString(),
    });
  }

  function handleSelectKolkataZone(zone: KolkataPrecisionZone) {
    setSelectedStateCode('WB');
    setKolkataMode(true);
    setPopup(null);
    setPopupAnchor(null);
    flyTo({ lat: zone.lat, lng: zone.lng }, 15, null);
    emitLocation({
      lat: zone.lat,
      lng: zone.lng,
      label: isHi ? `${zone.nameHi}, कोलकाता` : `${zone.name}, Kolkata`,
      address: zone.stationNote,
      stateName: 'West Bengal',
      source: 'city',
      updatedAt: new Date().toISOString(),
    });
  }

  function handleSelectState(region: IndianStateOrUT) {
    setSelectedStateCode(region.code);
    setKolkataMode(false);
    setPopup(null);
    setPopupAnchor(null);
    flyTo({ lat: region.lat, lng: region.lng }, region.defaultZoom, null);
    emitLocation({
      lat: region.lat,
      lng: region.lng,
      label: isHi ? `${region.nameHi} (${region.capitalHi})` : `${region.nameEn} (${region.capital})`,
      stateName: region.nameEn,
      source: 'state',
      updatedAt: new Date().toISOString(),
    });
  }

  function handleSelectCity(region: IndianStateOrUT, city: IndianCityPoint) {
    setSelectedStateCode(region.code);
    setKolkataMode(city.name === 'Kolkata');
    setPopup(null);
    setPopupAnchor(null);
    flyTo({ lat: city.lat, lng: city.lng }, city.name === 'Kolkata' ? KOLKATA_PRECISION_ZOOM : 12, null);
    emitLocation({
      lat: city.lat,
      lng: city.lng,
      label: isHi ? `${city.nameHi}, ${region.nameHi}` : `${city.name}, ${region.nameEn}`,
      stateName: region.nameEn,
      source: 'city',
      updatedAt: new Date().toISOString(),
    });
  }

  async function handleSelectPlaceSuggestion(suggestion: google.maps.places.AutocompleteSuggestion) {
    if (!placesLib || !suggestion.placePrediction) return;
    setPlaceFetchError('');
    const prediction = suggestion.placePrediction;
    const place = prediction.toPlace();

    try {
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
      });
      const loc = place.location;
      if (!loc) {
        setPlaceFetchError(
          isHi ? 'इस स्थान के निर्देशांक प्राप्त नहीं हुए।' : 'Could not resolve coordinates for this place.',
        );
        return;
      }
      const lat = Number(loc.lat().toFixed(6));
      const lng = Number(loc.lng().toFixed(6));
      const label = place.displayName || prediction.text.text;
      const address = place.formattedAddress || prediction.text.text;

      setPlaceQuery(label);
      setDropdownOpen(false);
      setPopup(null);
      setPopupAnchor(null);
      resetSession();

      flyTo({ lat, lng }, 13, place.viewport ?? null);
      emitLocation({
        lat,
        lng,
        label,
        address,
        source: 'places',
        updatedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err ?? '');
      if (/429|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|quota/i.test(msg)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      setPlaceFetchError(
        isHi
          ? 'Google Places विवरण लोड करने में त्रुटि हुई।'
          : 'Unable to load place details from Google Places.',
      );
    }
  }

  function applyGpsPosition(pos: GeolocationPosition) {
    const lat = Number(pos.coords.latitude.toFixed(6));
    const lng = Number(pos.coords.longitude.toFixed(6));
    const accuracyMeters = Math.round(pos.coords.accuracy);
    setGpsLoading(false);
    setGpsError('');
    setPopup(null);
    setPopupAnchor(null);

    flyTo({ lat, lng }, 15, null);
    emitLocation({
      lat,
      lng,
      label: isHi ? 'मेरी लाइव डिवाइस GPS लोकेशन' : 'Live Device GPS Location',
      accuracyMeters,
      source: 'gps',
      updatedAt: new Date().toISOString(),
    });
  }

  function handleDetectOnceGps() {
    if (!navigator.geolocation) {
      setGpsError(
        isHi
          ? 'इस ब्राउज़र/डिवाइस में GPS समर्थित नहीं है।'
          : 'Geolocation is not supported by this browser/device.',
      );
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      applyGpsPosition,
      (err) => {
        setGpsLoading(false);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? isHi
              ? 'लोकेशन अनुमति अस्वीकार की गई। ब्राउज़र में GPS अनुमति दें या ऊपर भारत का शहर खोजें।'
              : 'Location permission denied. Enable browser GPS access or search any Indian city above.'
            : isHi
              ? 'सटीक GPS सिग्नल प्राप्त नहीं हुआ; पुनः प्रयास करें।'
              : 'Unable to lock accurate GPS signal; please try again or pick a city.',
        );
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 },
    );
  }

  function handleToggleWatchGps() {
    if (!navigator.geolocation) {
      setGpsError(
        isHi ? 'इस ब्राउज़र में लाइव GPS ट्रैकिंग उपलब्ध नहीं है।' : 'Live GPS watch is unavailable.',
      );
      return;
    }
    if (watchingGps) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setWatchingGps(false);
      return;
    }

    setGpsError('');
    setGpsLoading(true);
    const id = navigator.geolocation.watchPosition(
      applyGpsPosition,
      (err) => {
        setGpsLoading(false);
        setWatchingGps(false);
        if (watchIdRef.current !== null) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? isHi
              ? 'लाइव GPS के लिए लोकेशन अनुमति आवश्यक है।'
              : 'Location permission is required for continuous live GPS tracking.'
            : isHi
              ? 'लाइव GPS स्ट्रीम बाधित हुई।'
              : 'Live GPS watch interrupted.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 2000 },
    );
    watchIdRef.current = id;
    setWatchingGps(true);
  }

  // Offset safety units/booths around the currently active hub so users can inspect local response coverage
  const hubLat = activeLocation.source === 'state' && !selectedState ? 28.6139 : activeLocation.lat;
  const hubLng = activeLocation.source === 'state' && !selectedState ? 77.209 : activeLocation.lng;

  const localizedPatrols = useMemo(
    () =>
      patrolUnits.map((u) => ({
        ...u,
        lat: Number((hubLat + (u.mapY - 50) * 0.00045).toFixed(5)),
        lng: Number((hubLng + (u.mapX - 50) * 0.00045).toFixed(5)),
      })),
    [patrolUnits, hubLat, hubLng],
  );

  const localizedSafeZones = useMemo(
    () =>
      safeZones.map((sz) => ({
        ...sz,
        lat: Number((hubLat + (sz.mapY - 50) * 0.00045).toFixed(5)),
        lng: Number((hubLng + (sz.mapX - 50) * 0.00045).toFixed(5)),
      })),
    [safeZones, hubLat, hubLng],
  );

  const whatsAppUrl = buildWhatsAppShareUrl({
    lat: activeLocation.lat,
    lng: activeLocation.lng,
    sector: activeLocation.label,
    lang,
  });

  return (
    <div className="space-y-5">
      {/* Search Any of 4,000+ Indian Cities / Towns / Districts + Live GPS Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Google Places Search Box (4,000+ cities, towns, districts, campuses) */}
          <div className="lg:col-span-6 relative">
            <label htmlFor="india-places-search" className="block text-xs font-semibold text-slate-800 mb-1.5">
              {isHi
                ? 'भारत के 4,000+ शहर, कस्बे, जिले या लैंडमार्क खोजें'
                : 'Search Any Indian City, Town, District, or Landmark (4,000+ Places)'}
            </label>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                id="india-places-search"
                type="text"
                value={placeQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setPlaceQuery(e.target.value);
                  setDropdownOpen(true);
                  setPlaceFetchError('');
                }}
                placeholder={
                  isHi
                    ? 'जैसे: वाराणसी, कोटा, सिलिगुड़ी, काकीनाडा, लेह, मैसूर, गुरुग्राम...'
                    : 'e.g., Varanasi, Kota, Siliguri, Kakinada, Leh, Mysuru, Udaipur...'
                }
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-9 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {placeQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setPlaceQuery('');
                    setDropdownOpen(false);
                    resetSession();
                  }}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {dropdownOpen && (suggestions.length > 0 || isSearchingPlaces || autocompleteError) && (
              <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
                {isSearchingPlaces && (
                  <p className="px-4 py-2.5 text-xs text-slate-500">
                    {isHi ? 'भारत में स्थान खोजा जा रहा है...' : 'Searching Indian cities, towns & districts...'}
                  </p>
                )}

                {autocompleteError && (
                  <div className="px-4 py-2.5 text-xs text-rose-700 flex items-center justify-between gap-2 bg-rose-50">
                    <span>
                      {isHi ? 'सुझाव लोड नहीं हो सके।' : 'Autocomplete search unavailable.'}
                    </span>
                    <button
                      type="button"
                      onClick={retryAutocomplete}
                      className="font-semibold underline cursor-pointer"
                    >
                      {isHi ? 'पुनः प्रयास करें' : 'Retry'}
                    </button>
                  </div>
                )}

                {suggestions.length > 0 && (
                  <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {suggestions.map((sug) => {
                      const pred = sug.placePrediction;
                      if (!pred) return null;
                      return (
                        <li key={pred.placeId || pred.text.text}>
                          <button
                            type="button"
                            onClick={() => void handleSelectPlaceSuggestion(sug)}
                            className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                          >
                            <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <span className="text-xs sm:text-sm text-slate-900">{pred.text.text}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
            {placeFetchError && <p className="mt-1.5 text-xs text-rose-700">{placeFetchError}</p>}
          </div>

          {/* Live GPS Controls */}
          <div className="lg:col-span-6 flex flex-col justify-end">
            <p className="text-xs font-semibold text-slate-800 mb-1.5">
              {isHi ? 'सटीक लाइव GPS व मानचित्र नियंत्रण' : 'Live Device GPS & India Map Controls'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDetectOnceGps}
                disabled={gpsLoading}
                className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <LocateFixed className="w-4 h-4" />
                {gpsLoading
                  ? isHi
                    ? 'GPS लॉक हो रहा है...'
                    : 'Locking GPS...'
                  : isHi
                    ? 'मेरा सटीक GPS पिन करें'
                    : 'Detect My Live GPS'}
              </button>

              <button
                type="button"
                onClick={handleToggleWatchGps}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  watchingGps
                    ? 'bg-emerald-700 border-emerald-700 text-white'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-slate-900'
                }`}
              >
                <Radio className="w-4 h-4" />
                {watchingGps
                  ? isHi
                    ? 'लाइव ट्रैकिंग चालू (रोकें)'
                    : 'Live GPS Watch: ON'
                  : isHi
                    ? 'निरंतर GPS ट्रैक करें'
                    : 'Continuous GPS Watch'}
              </button>

              <button
                type="button"
                onClick={handleEnterKolkataPrecision}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  kolkataMode
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-white border-rose-300 text-rose-700 hover:bg-rose-50'
                }`}
              >
                <MapPin className="w-4 h-4" />
                {isHi ? 'कोलकाता सटीक मैप (12 जोन)' : 'Kolkata Precision (12 Zones)'}
              </button>

              <button
                type="button"
                onClick={handleResetAllIndia}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 hover:border-slate-900 bg-white text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                {isHi ? 'पूरा भारत (36)' : 'All India (36)'}
              </button>
            </div>
          </div>
        </div>

        {/* Active Coordinates / Accuracy Telemetry Strip */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-950">{activeLocation.label}</p>
            {activeLocation.address && <p className="text-slate-600">{activeLocation.address}</p>}
            <p className="font-mono tabular-nums text-slate-700">
              Lat {activeLocation.lat.toFixed(6)}, Lng {activeLocation.lng.toFixed(6)}
              {typeof activeLocation.accuracyMeters === 'number'
                ? ` · ±${activeLocation.accuracyMeters}m`
                : ''}{' '}
              · {formatIstDateTime(activeLocation.updatedAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {isHi ? 'WhatsApp लाइव पिन' : 'Share on WhatsApp'}
            </a>
            <a
              href={`https://maps.google.com/?q=${activeLocation.lat},${activeLocation.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-slate-900 text-slate-900 font-semibold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Google Maps
            </a>
          </div>
        </div>

        {gpsError && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
            {gpsError}
          </div>
        )}
      </div>

      {/* Main Split: Interactive Google Map of India + 28 States & 8 UTs Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Google Map Canvas */}
        <div className="lg:col-span-8 bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                {isHi
                  ? 'सटीक लाइव भारत मानचित्र (28 राज्य व 8 केंद्र शासित प्रदेश)'
                  : 'Precise Interactive Map of India (28 States & 8 Union Territories)'}
              </h2>
              <p className="text-xs text-slate-400">
                {isHi
                  ? 'किसी भी राज्य/UT मार्कर पर क्लिक करके शहर देखें या ऊपर 4,000+ भारतीय शहरों में खोजें'
                  : 'Click any State/UT pin to inspect cities & towns, or search 4,000+ Indian places above'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-slate-900 border border-slate-700 text-xs">
                {(['roadmap', 'hybrid', 'terrain'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMapTypeId(t)}
                    className={`px-2.5 py-1 rounded-md capitalize cursor-pointer transition-colors ${
                      mapTypeId === t
                        ? 'bg-white text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowSafetyOverlay((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${
                  showSafetyOverlay
                    ? 'bg-emerald-950 border-emerald-700 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {isHi ? 'पैट्रोल ओवरले' : 'Safety Pins'}
              </button>
            </div>
          </div>

          <div
            className={`w-full rounded-xl overflow-hidden border border-slate-800 ${
              compact ? 'h-[380px]' : 'h-[460px] lg:h-[520px]'
            }`}
          >
            <GoogleMap
              mapId={MAP_ID}
              defaultCenter={INDIA_CENTER}
              defaultZoom={INDIA_DEFAULT_ZOOM}
              mapTypeId={mapTypeId}
              gestureHandling="greedy"
              streetViewControl={false}
              fullscreenControl={true}
              mapTypeControl={false}
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              onClick={() => {
                setPopup(null);
                setPopupAnchor(null);
              }}
            >
              <CameraController target={cameraTarget} />

              {/* All 36 States & Union Territories Pins when browsing India */}
              {!selectedState &&
                INDIA_STATES_AND_UTS.map((region) => (
                  <SelectablePinMarker
                    key={region.code}
                    position={{ lat: region.lat, lng: region.lng }}
                    title={`${region.nameEn} (${region.type})`}
                    background={region.type === 'State' ? '#0f172a' : '#be123c'}
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    glyphText={region.code}
                    scale={0.85}
                    onSelect={(anchor) => {
                      setPopupAnchor(anchor);
                      setPopup({
                        position: { lat: region.lat, lng: region.lng },
                        title: isHi ? region.nameHi : region.nameEn,
                        subtitle: `${isHi ? 'राजधानी:' : 'Capital:'} ${
                          isHi ? region.capitalHi : region.capital
                        } · ${region.helplineNote}`,
                        badge: region.type,
                        lat: region.lat,
                        lng: region.lng,
                        stateCode: region.code,
                      });
                    }}
                  />
                ))}

              {/* Kolkata 12-Sector Precision Pins */}
              {kolkataMode &&
                KOLKATA_PRECISION_ZONES.map((zone) => (
                  <SelectablePinMarker
                    key={zone.id}
                    position={{ lat: zone.lat, lng: zone.lng }}
                    title={`${zone.name} (${zone.zoneType})`}
                    background={zone.zoneType === 'Police HQ / FIR Desk' ? '#e11d48' : '#0284c7'}
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    scale={1.05}
                    onSelect={(anchor) => {
                      setPopupAnchor(anchor);
                      setPopup({
                        position: { lat: zone.lat, lng: zone.lng },
                        title: isHi ? zone.nameHi : zone.name,
                        subtitle: zone.stationNote,
                        badge: zone.zoneType,
                        lat: zone.lat,
                        lng: zone.lng,
                      });
                    }}
                  />
                ))}

              {/* Major Cities / Towns / District HQs when a non-Kolkata State or UT is selected */}
              {selectedState &&
                !kolkataMode &&
                selectedState.cities.map((city) => (
                  <SelectablePinMarker
                    key={`${selectedState.code}-${city.name}`}
                    position={{ lat: city.lat, lng: city.lng }}
                    title={`${city.name} (${city.kind})`}
                    background={city.kind === 'Capital' ? '#e11d48' : '#0284c7'}
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    scale={city.kind === 'Capital' ? 1.1 : 0.9}
                    onSelect={(anchor) => {
                      setPopupAnchor(anchor);
                      setPopup({
                        position: { lat: city.lat, lng: city.lng },
                        title: isHi ? city.nameHi : city.name,
                        subtitle: `${isHi ? selectedState.nameHi : selectedState.nameEn} · ${city.kind}`,
                        badge: selectedState.helplineNote,
                        lat: city.lat,
                        lng: city.lng,
                      });
                    }}
                  />
                ))}

              {/* Active GPS / Searched Place Pin */}
              {(activeLocation.source === 'gps' || activeLocation.source === 'places') && (
                <SelectablePinMarker
                  position={{ lat: activeLocation.lat, lng: activeLocation.lng }}
                  title={activeLocation.label}
                  background={activeLocation.source === 'gps' ? '#f59e0b' : '#10b981'}
                  borderColor="#ffffff"
                  glyphColor="#0f172a"
                  scale={1.2}
                  onSelect={(anchor) => {
                    setPopupAnchor(anchor);
                    setPopup({
                      position: { lat: activeLocation.lat, lng: activeLocation.lng },
                      title: activeLocation.label,
                      subtitle:
                        activeLocation.address ||
                        (typeof activeLocation.accuracyMeters === 'number'
                          ? `GPS Accuracy ±${activeLocation.accuracyMeters}m`
                          : 'Selected India Location'),
                      lat: activeLocation.lat,
                      lng: activeLocation.lng,
                    });
                  }}
                />
              )}

              {/* Safety Overlay: Patrol Units, Pink Police Booths & Active SOS around active hub */}
              {showSafetyOverlay &&
                localizedSafeZones.map((sz) => (
                  <SelectablePinMarker
                    key={sz.id}
                    position={{ lat: sz.lat, lng: sz.lng }}
                    title={`${sz.name} (${sz.lightingScore}% lit)`}
                    background="#0ea5e9"
                    borderColor="#0f172a"
                    glyphColor="#ffffff"
                    scale={0.85}
                    onSelect={(anchor) => {
                      setPopupAnchor(anchor);
                      setPopup({
                        position: { lat: sz.lat, lng: sz.lng },
                        title: sz.name,
                        subtitle: `${sz.type} · ${sz.lightingScore}% lit`,
                        lat: sz.lat,
                        lng: sz.lng,
                      });
                    }}
                  />
                ))}

              {showSafetyOverlay &&
                localizedPatrols.map((unit) => (
                  <SelectablePinMarker
                    key={unit.id}
                    position={{ lat: unit.lat, lng: unit.lng }}
                    title={`${unit.callSign} · ${unit.officerName}`}
                    background="#059669"
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    scale={0.9}
                    onSelect={(anchor) => {
                      setPopupAnchor(anchor);
                      setPopup({
                        position: { lat: unit.lat, lng: unit.lng },
                        title: `${unit.callSign} · ${unit.officerName}`,
                        subtitle: `${unit.status} · ETA ${unit.etaMinutes} min`,
                        lat: unit.lat,
                        lng: unit.lng,
                      });
                    }}
                  />
                ))}

              {showSafetyOverlay &&
                activeAlerts.map((alert) => (
                  <SelectablePinMarker
                    key={alert.id}
                    position={{ lat: alert.lat, lng: alert.lng }}
                    title={`SOS ${alert.code} · ${alert.sector}`}
                    background="#e11d48"
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    glyphText="!"
                    scale={1.15}
                    onSelect={(anchor) => {
                      setPopupAnchor(anchor);
                      setPopup({
                        position: { lat: alert.lat, lng: alert.lng },
                        title: `SOS ${alert.code}`,
                        subtitle: `${alert.sector} · ${alert.status}`,
                        lat: alert.lat,
                        lng: alert.lng,
                      });
                    }}
                  />
                ))}

              {popup && popupAnchor && (
                <InfoWindow
                  anchor={popupAnchor}
                  maxWidth={270}
                  onCloseClick={() => {
                    setPopup(null);
                    setPopupAnchor(null);
                  }}
                >
                  <div className="text-slate-900 space-y-1.5 p-0.5">
                    {popup.badge && (
                      <p className="text-[11px] font-semibold text-rose-700">{popup.badge}</p>
                    )}
                    <p className="text-sm font-bold text-slate-950">{popup.title}</p>
                    <p className="text-xs text-slate-600">{popup.subtitle}</p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500">
                      {popup.lat.toFixed(4)}, {popup.lng.toFixed(4)}
                    </p>
                    {popup.stateCode && (
                      <button
                        type="button"
                        onClick={() => {
                          const found = INDIA_STATES_AND_UTS.find((r) => r.code === popup.stateCode);
                          if (found) handleSelectState(found);
                        }}
                        className="mt-1 px-2.5 py-1 rounded-md bg-slate-950 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        {isHi ? 'शहर व जिले देखें' : 'Zoom to Cities & Districts'}
                      </button>
                    )}
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-4">
              <span>{isHi ? 'काला/गुलाबी: 28 राज्य व 8 UT' : 'Dark/Rose: 28 States & 8 UTs'}</span>
              <span>{isHi ? 'एम्बर/हरा: आपका GPS / खोजा गया शहर' : 'Amber/Green: GPS / Searched Place'}</span>
              <span>{isHi ? 'नीला/हरा: पिंक बूथ व शक्ति दल' : 'Blue/Emerald: Safe Zones & Shakti Patrol'}</span>
            </div>
            <span className="font-mono tabular-nums text-slate-300">
              {selectedState
                ? `${selectedState.nameEn} (${selectedState.cities.length} hubs)`
                : '28 States · 8 Union Territories'}
            </span>
          </div>
        </div>

        {/* Right: All 28 States & 8 Union Territories Navigator */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-4 max-h-[620px]">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-950">
                {isHi ? '28 राज्य व 8 केंद्र शासित प्रदेश' : '28 States & 8 Union Territories'}
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {filteredRegions.length} / 36
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs">
              {(
                [
                  { id: 'all', labelEn: 'All (36)', labelHi: 'सभी (36)' },
                  { id: 'State', labelEn: '28 States', labelHi: '28 राज्य' },
                  { id: 'Union Territory', labelEn: '8 UTs', labelHi: '8 UT' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRegionFilter(tab.id)}
                  className={`flex-1 py-1.5 px-2 rounded-lg font-medium cursor-pointer transition-colors ${
                    regionFilter === tab.id
                      ? 'bg-white text-slate-950 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {isHi ? tab.labelHi : tab.labelEn}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={stateSearch}
              onChange={(e) => setStateSearch(e.target.value)}
              placeholder={
                isHi ? 'राज्य, UT या प्रमुख शहर फ़िल्टर करें...' : 'Filter state, UT, or major city...'
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {/* Kolkata 12-Sector Precision Drill-down */}
          {kolkataMode && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/75 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-rose-700">
                    Kolkata Police 100 / 1091 · Zero-FIR Ready
                  </p>
                  <p className="text-sm font-bold text-slate-950">
                    {isHi ? 'कोलकाता 12 सटीक सुरक्षा जोन' : 'Kolkata 12 Precision Hubs'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetAllIndia}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline cursor-pointer"
                >
                  {isHi ? 'सभी देखें' : 'All 36'}
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
                {KOLKATA_PRECISION_ZONES.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handleSelectKolkataZone(zone)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:border-slate-900 text-[11px] font-medium text-slate-800 cursor-pointer"
                  >
                    {isHi ? zone.nameHi : zone.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Drill-down Cities inside selected State/UT */}
          {selectedState && !kolkataMode && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-rose-700">
                    {selectedState.type} · {selectedState.helplineNote}
                  </p>
                  <p className="text-sm font-bold text-slate-950">
                    {isHi ? selectedState.nameHi : selectedState.nameEn}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetAllIndia}
                  className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline cursor-pointer"
                >
                  {isHi ? 'सभी देखें' : 'All 36'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedState.cities.map((city) => (
                  <button
                    key={city.name}
                    type="button"
                    onClick={() => handleSelectCity(selectedState, city)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:border-slate-900 text-xs font-medium text-slate-800 cursor-pointer"
                  >
                    {isHi ? city.nameHi : city.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Scrollable Directory of all 36 regions */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {filteredRegions.map((region) => {
              const active = region.code === selectedStateCode;
              return (
                <button
                  key={region.code}
                  type="button"
                  onClick={() => handleSelectState(region)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    active ? 'bg-slate-950 text-white' : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">
                      {isHi ? region.nameHi : region.nameEn}
                    </p>
                    <p
                      className={`text-[11px] truncate ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {isHi ? region.capitalHi : region.capital} · {region.cities.length}{' '}
                      {isHi ? 'प्रमुख केंद्र' : 'hubs'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-[11px] font-mono tabular-nums font-semibold ${
                        active ? 'text-rose-300' : 'text-slate-500'
                      }`}
                    >
                      {region.code}
                    </span>
                    <p className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                      {region.type === 'State' ? (isHi ? 'राज्य' : 'State') : 'UT'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function IndiaGoogleMapPanel(props: IndiaGoogleMapPanelProps) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 space-y-2 text-sm text-amber-950">
        <p className="font-semibold flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-700" />
          {isHi ? 'Google Maps API कुंजी आवश्यक है' : 'Google Maps API key unavailable'}
        </p>
        <p className="text-xs text-amber-900">
          {isHi
            ? 'लाइव भारत मानचित्र लोड करने के लिए VITE_GOOGLE_MAPS_API_KEY कॉन्फ़िगर होना आवश्यक है।'
            : 'Configure VITE_GOOGLE_MAPS_API_KEY to render the live interactive map of India.'}
        </p>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={['marker', 'places']}
      region="IN"
      language={isHi ? 'hi' : 'en'}
    >
      <IndiaMapWorkspace {...props} />
    </APIProvider>
  );
}
