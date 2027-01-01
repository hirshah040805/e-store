"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export interface ResolvedMapAddress {
  addressLine: string
  city: string
  state: string
  postalCode: string
  country: string
  lat: number
  lng: number
  formattedAddress: string
}

interface CandidateMatch {
  formattedAddress: string
  lat: number
  lng: number
  resolved: ResolvedMapAddress
}

interface GoogleMapsAddressPickerProps {
  /** Google Maps browser API key (optional override from server component) */
  apiKey?: string
  /** Full address text built from current shipping form fields */
  addressQuery: string
  /** Existing coordinates (e.g. from saved address) */
  initialLat?: number | null
  initialLng?: number | null
  /** Whether current coordinates are confirmed */
  confirmed?: boolean
  /** Called when user picks or drags pin, or selects a geocoded match */
  onAddressResolved: (data: ResolvedMapAddress) => void
  /** Called when user clicks Confirm Delivery Location */
  onConfirmLocation: (coords: { lat: number; lng: number; formattedAddress: string }) => void
}

const DEFAULT_CENTER = { lat: 23.0225, lng: 72.5714 } // Ahmedabad, India fallback

type MapsLoadResult = { ok: true } | { ok: false; reason: string }

let mapsLoaderPromise: Promise<MapsLoadResult> | null = null

function loadGoogleMapsScript(apiKey: string): Promise<MapsLoadResult> {
  if (typeof window === "undefined") {
    return Promise.resolve({ ok: false, reason: "Google Maps can only load in a browser." })
  }
  if ((window as any).google?.maps?.Map) {
    return Promise.resolve({ ok: true })
  }
  if (mapsLoaderPromise) return mapsLoaderPromise

  mapsLoaderPromise = new Promise<MapsLoadResult>((resolve) => {
    let settled = false
    const finish = (result: MapsLoadResult) => {
      if (settled) return
      settled = true
      clearTimeout(timeoutId)
      if (!result.ok) {
        mapsLoaderPromise = null
      }
      resolve(result)
    }

    const timeoutId = window.setTimeout(() => {
      finish({
        ok: false,
        reason: "Timed out while loading Google Maps. Check network connectivity or Content Security Policy.",
      })
    }, 15000)

    const callbackName = "__claspoGoogleMapsReady"
    ;(window as any)[callbackName] = () => {
      if ((window as any).google?.maps?.Map) {
        finish({ ok: true })
      } else {
        finish({
          ok: false,
          reason: "Google Maps callback fired, but google.maps.Map is unavailable.",
        })
      }
    }

    const existing = document.getElementById("claspo-google-maps-sdk") as HTMLScriptElement | null
    if (existing) {
      if ((window as any).google?.maps?.Map) {
        finish({ ok: true })
        return
      }
      if (existing.dataset.failed === "true") {
        existing.remove()
      } else {
        existing.addEventListener("load", () => {
          if ((window as any).google?.maps?.Map) finish({ ok: true })
        })
        existing.addEventListener("error", () => {
          existing.dataset.failed = "true"
          finish({
            ok: false,
            reason: "Google Maps script was blocked or failed to download (check CSP script-src and network).",
          })
        })
        return
      }
    }

    const script = document.createElement("script")
    script.id = "claspo-google-maps-sdk"
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&callback=${callbackName}`
    script.async = true
    script.defer = true
    script.onerror = (event) => {
      script.dataset.failed = "true"
      if (process.env.NODE_ENV !== "production") {
        const errEvt = event as ErrorEvent
        console.error("[GoogleMapsAddressPicker] Script load error:", {
          type: errEvt?.type || "error",
          message: errEvt?.message || "Blocked by CSP, browser extension, or network failure",
          origin: window.location.origin,
        })
      }
      finish({
        ok: false,
        reason: "Google Maps script failed to load (blocked by browser/CSP or network error).",
      })
    }
    document.head.appendChild(script)
  })

  return mapsLoaderPromise
}

function parseGeocoderResult(result: any, latOverride?: number, lngOverride?: number): ResolvedMapAddress {
  const comps: Array<{ long_name: string; short_name: string; types: string[] }> =
    result?.address_components || []

  const getComp = (...types: string[]) => {
    for (const t of types) {
      const found = comps.find((c) => c.types.includes(t))
      if (found?.long_name) return found.long_name
    }
    return ""
  }

  const subpremise = getComp("subpremise")
  const premise = getComp("premise")
  const streetNumber = getComp("street_number")
  const route = getComp("route")
  const sublocality2 = getComp("sublocality_level_2", "neighborhood")
  const sublocality1 = getComp("sublocality_level_1", "sublocality")
  const landmark = getComp("point_of_interest")

  const lineParts = [
    [subpremise, premise, streetNumber].filter(Boolean).join(", "),
    route,
    sublocality2,
    sublocality1,
    landmark && landmark !== premise ? `Near ${landmark}` : "",
  ].filter(Boolean)

  const city = getComp("locality", "administrative_area_level_3", "administrative_area_level_2")
  const state = getComp("administrative_area_level_1")
  const rawPin = getComp("postal_code").replace(/\D/g, "")
  const postalCode = /^[1-9][0-9]{5}$/.test(rawPin) ? rawPin : ""
  const country = getComp("country") || "India"

  const loc = result?.geometry?.location
  const lat =
    typeof latOverride === "number"
      ? latOverride
      : typeof loc?.lat === "function"
        ? loc.lat()
        : Number(loc?.lat || DEFAULT_CENTER.lat)
  const lng =
    typeof lngOverride === "number"
      ? lngOverride
      : typeof loc?.lng === "function"
        ? loc.lng()
        : Number(loc?.lng || DEFAULT_CENTER.lng)

  const addressLine =
    lineParts.join(", ").slice(0, 200) ||
    String(result?.formatted_address || "")
      .split(",")
      .slice(0, 3)
      .join(",")
      .trim()
      .slice(0, 200)

  return {
    addressLine,
    city: city.slice(0, 100),
    state: state.slice(0, 100),
    postalCode,
    country,
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
    formattedAddress: String(result?.formatted_address || addressLine),
  }
}

export default function GoogleMapsAddressPicker({
  apiKey: propApiKey,
  addressQuery,
  initialLat,
  initialLng,
  confirmed = false,
  onAddressResolved,
  onConfirmLocation,
}: GoogleMapsAddressPickerProps) {
  const apiKey = (propApiKey || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "").trim()
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<any>(null)
  const markerRef = useRef<any>(null)
  const geocoderRef = useRef<any>(null)
  const skipNextAutoGeocodeRef = useRef(false)
  const lastGeocodedQueryRef = useRef("")
  const geocodeSeqRef = useRef(0)
  const onAddressResolvedRef = useRef(onAddressResolved)
  onAddressResolvedRef.current = onAddressResolved

  const [sdkReady, setSdkReady] = useState(false)
  const [sdkFailed, setSdkFailed] = useState(false)
  const [sdkErrorReason, setSdkErrorReason] = useState<string>("")
  const [retryCount, setRetryCount] = useState(0)
  const [locating, setLocating] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ type: "info" | "error" | "success"; text: string } | null>(null)
  const [candidates, setCandidates] = useState<CandidateMatch[]>([])
  const [pinnedCoords, setPinnedCoords] = useState<{
    lat: number
    lng: number
    formattedAddress: string
  } | null>(
    typeof initialLat === "number" && typeof initialLng === "number"
      ? { lat: initialLat, lng: initialLng, formattedAddress: addressQuery || "" }
      : null
  )
  const initialCoordsRef = useRef({ lat: initialLat, lng: initialLng })
  initialCoordsRef.current = { lat: initialLat, lng: initialLng }

  const moveMarker = useCallback((lat: number, lng: number, zoom = 16) => {
    if (!mapRef.current || !markerRef.current) return
    const pos = { lat, lng }
    markerRef.current.setPosition(pos)
    mapRef.current.panTo(pos)
    if (mapRef.current.getZoom() < zoom) {
      mapRef.current.setZoom(zoom)
    }
  }, [])

  const reverseGeocode = useCallback(
    (lat: number, lng: number) => {
      if (!geocoderRef.current) return
      const seq = ++geocodeSeqRef.current
      setGeocoding(true)
      setCandidates([])
      geocoderRef.current.geocode({ location: { lat, lng } }, (results: any[], status: string) => {
        if (seq !== geocodeSeqRef.current) return
        setGeocoding(false)
        if (status === "OK" && Array.isArray(results) && results.length > 0) {
          const parsed = parseGeocoderResult(results[0], lat, lng)
          if (!parsed.postalCode && results.length > 1) {
            for (const extra of results.slice(1)) {
              const extraParsed = parseGeocoderResult(extra, lat, lng)
              if (extraParsed.postalCode) {
                parsed.postalCode = extraParsed.postalCode
                break
              }
            }
          }
          skipNextAutoGeocodeRef.current = true
          lastGeocodedQueryRef.current = parsed.formattedAddress
          setPinnedCoords({ lat: parsed.lat, lng: parsed.lng, formattedAddress: parsed.formattedAddress })
          setStatusMsg(
            parsed.postalCode
              ? null
              : {
                  type: "info",
                  text: "Location pinned, but Google Maps did not return a PIN code for this spot. Please enter the 6-digit PIN code manually.",
                }
          )
          onAddressResolved(parsed)
        } else {
          setPinnedCoords({ lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6, formattedAddress: "" })
          setStatusMsg({
            type: "error",
            text: "Pinned coordinates selected, but street details could not be resolved. You can enter the address manually.",
          })
        }
      })
    },
    [onAddressResolved]
  )
  const reverseGeocodeRef = useRef(reverseGeocode)
  reverseGeocodeRef.current = reverseGeocode

  const autoRetryAttemptRef = useRef(0)

  // Load Maps JS SDK once (with controlled backoff retry for transient network failures only)
  useEffect(() => {
    if (!apiKey) {
      console.error("[GoogleMapsAddressPicker] Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY.")
      setSdkErrorReason("Google Maps API key is not configured.")
      setSdkFailed(true)
      return
    }
    let mounted = true
    let authFailed = false
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    setSdkFailed(false)
    setSdkErrorReason("")

    const prevAuthFailure = (window as any).gm_authFailure
    ;(window as any).gm_authFailure = () => {
      authFailed = true
      if (retryTimer) {
        clearTimeout(retryTimer)
        retryTimer = null
      }
      console.error(
        `[GoogleMapsAddressPicker] Google Maps authentication/referrer error on origin ${window.location.origin}. Check HTTP referrer restrictions, billing, and Maps JavaScript API enablement.`
      )
      if (mounted) {
        setSdkErrorReason(
          `Google Maps authorization failed on ${window.location.origin}. Ensure this domain/port is allowed in Google Cloud API key HTTP referrers.`
        )
        setSdkFailed(true)
        setSdkReady(false)
      }
      if (typeof prevAuthFailure === "function") prevAuthFailure()
    }

    loadGoogleMapsScript(apiKey).then((result) => {
      if (!mounted || authFailed) return
      if (result.ok) {
        autoRetryAttemptRef.current = 0
        setSdkReady(true)
      } else {
        if (process.env.NODE_ENV !== "production") {
          console.error(`[GoogleMapsAddressPicker] ${result.reason}`)
        }
        // Only auto-retry transient load failures up to 2 times with increasing delay
        if (autoRetryAttemptRef.current < 2) {
          const delayMs = autoRetryAttemptRef.current === 0 ? 1500 : 3500
          autoRetryAttemptRef.current += 1
          retryTimer = setTimeout(() => {
            if (mounted && !authFailed) {
              setRetryCount((c) => c + 1)
            }
          }, delayMs)
          return
        }
        setSdkErrorReason(result.reason)
        setSdkFailed(true)
      }
    })
    return () => {
      mounted = false
      if (retryTimer) clearTimeout(retryTimer)
      ;(window as any).gm_authFailure = prevAuthFailure
    }
  }, [apiKey, retryCount])

  // Initialize Map & Draggable Marker
  useEffect(() => {
    if (!sdkReady || !mapContainerRef.current || mapRef.current) return
    const g = (window as any).google
    if (!g?.maps) return

    const { lat: initLat, lng: initLng } = initialCoordsRef.current
    const startCenter =
      typeof initLat === "number" && typeof initLng === "number"
        ? { lat: initLat, lng: initLng }
        : DEFAULT_CENTER

    const map = new g.maps.Map(mapContainerRef.current, {
      center: startCenter,
      zoom: typeof initLat === "number" ? 16 : 5,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      gestureHandling: "greedy",
    })

    const marker = new g.maps.Marker({
      position: startCenter,
      map,
      draggable: true,
      title: "Drag to adjust delivery location",
    })

    geocoderRef.current = new g.maps.Geocoder()
    mapRef.current = map
    markerRef.current = marker

    map.addListener("click", (e: any) => {
      if (!e?.latLng) return
      const lat = e.latLng.lat()
      const lng = e.latLng.lng()
      marker.setPosition({ lat, lng })
      map.panTo({ lat, lng })
      reverseGeocodeRef.current(lat, lng)
    })

    marker.addListener("dragend", (e: any) => {
      if (!e?.latLng) return
      const lat = e.latLng.lat()
      const lng = e.latLng.lng()
      map.panTo({ lat, lng })
      reverseGeocodeRef.current(lat, lng)
    })
  }, [sdkReady])

  // Forward geocode when customer edits Street/Area/Landmark or Postal Code (debounced)
  const forwardGeocode = useCallback(
    (query: string, explicit = false) => {
      const clean = query.trim()
      const isPinOnly = /^[1-9][0-9]{5}$/.test(clean)
      if (!geocoderRef.current || (!isPinOnly && clean.length < 6)) return
      if (!explicit && clean === lastGeocodedQueryRef.current) return

      const seq = ++geocodeSeqRef.current
      setGeocoding(true)
      setCandidates([])
      geocoderRef.current.geocode(
        { address: clean, componentRestrictions: { country: "IN" } },
        (results: any[], status: string) => {
          if (seq !== geocodeSeqRef.current) return
          setGeocoding(false)
          if (status === "OK" && Array.isArray(results) && results.length > 0) {
            lastGeocodedQueryRef.current = clean
            if (results.length === 1) {
              const parsed = parseGeocoderResult(results[0])
              moveMarker(parsed.lat, parsed.lng, 16)
              setPinnedCoords({
                lat: parsed.lat,
                lng: parsed.lng,
                formattedAddress: parsed.formattedAddress,
              })
              if (explicit) {
                skipNextAutoGeocodeRef.current = true
                onAddressResolvedRef.current(parsed)
              }
              setStatusMsg(null)
            } else {
              const list: CandidateMatch[] = results.slice(0, 4).map((r) => {
                const parsed = parseGeocoderResult(r)
                return {
                  formattedAddress: parsed.formattedAddress,
                  lat: parsed.lat,
                  lng: parsed.lng,
                  resolved: parsed,
                }
              })
              setCandidates(list)
              moveMarker(list[0].lat, list[0].lng, 15)
              setPinnedCoords({
                lat: list[0].lat,
                lng: list[0].lng,
                formattedAddress: list[0].formattedAddress,
              })
              if (explicit) {
                skipNextAutoGeocodeRef.current = true
                onAddressResolvedRef.current(list[0].resolved)
              }
              setStatusMsg({
                type: "info",
                text: "Multiple matching locations found. Select the best match below or adjust the pin.",
              })
            }
          } else if (status === "ZERO_RESULTS") {
            setStatusMsg({
              type: "error",
              text: "Could not locate that address on the map. Please check the address or drag the pin manually.",
            })
          } else {
            setStatusMsg({
              type: "error",
              text: "Map address lookup is temporarily unavailable. You can still place the pin or continue checkout.",
            })
          }
        }
      )
    },
    [moveMarker]
  )

  useEffect(() => {
    if (!sdkReady) return
    if (skipNextAutoGeocodeRef.current) {
      skipNextAutoGeocodeRef.current = false
      return
    }
    const clean = addressQuery.trim()
    const isPinOnly = /^[1-9][0-9]{5}$/.test(clean)
    if ((!isPinOnly && clean.length < 8) || clean === lastGeocodedQueryRef.current) return
    const timer = setTimeout(() => {
      forwardGeocode(clean, false)
    }, 950)
    return () => clearTimeout(timer)
  }, [addressQuery, sdkReady, forwardGeocode])

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatusMsg({
        type: "error",
        text: "Geolocation is not supported by your browser. Please select your location on the map.",
      })
      return
    }
    setLocating(true)
    setStatusMsg(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        moveMarker(lat, lng, 17)
        reverseGeocode(lat, lng)
      },
      (err) => {
        setLocating(false)
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Please allow location access or select your pin on the map."
            : "Unable to detect your current location. Please drop the pin on the map manually."
        setStatusMsg({ type: "error", text: msg })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    )
  }

  if (sdkFailed) {
    return (
      <div
        style={{
          marginBottom: 20,
          padding: "12px 14px",
          borderRadius: 10,
          background: "#FEF2F2",
          border: "1px solid #FECACA",
          color: "#991B1B",
          fontSize: 13,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <span>
          {sdkErrorReason || "Interactive map could not be loaded."} You can still complete checkout using the address fields above.
        </span>
        <button
          type="button"
          onClick={() => {
            mapsLoaderPromise = null
            autoRetryAttemptRef.current = 0
            setRetryCount((c) => c + 1)
          }}
          style={{
            padding: "6px 12px",
            borderRadius: 6,
            border: "1px solid #DC2626",
            background: "#FFFFFF",
            color: "#DC2626",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Retry Map
        </button>
      </div>
    )
  }

  return (
    <div
      style={{
        marginBottom: 22,
        padding: 16,
        borderRadius: 12,
        border: "1px solid #E5E7EB",
        background: "#FFFFFF",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: "#17191C" }}>
            Pin Delivery Location on Map
          </div>
          <div style={{ fontSize: 12, color: "#6B7280" }}>
            Click the map or drag the pin to auto-fill your delivery address
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            onClick={() => forwardGeocode(addressQuery, true)}
            disabled={!sdkReady || geocoding || addressQuery.trim().length < 6}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #D1D5DB",
              background: "#F9FAFB",
              color: "#17191C",
              fontSize: 12.5,
              fontWeight: 600,
              cursor: !sdkReady || geocoding || addressQuery.trim().length < 6 ? "not-allowed" : "pointer",
            }}
          >
            {geocoding ? "Locating..." : "Locate Address"}
          </button>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={!sdkReady || locating}
            style={{
              padding: "8px 12px",
              borderRadius: 8,
              border: "1px solid #d40027",
              background: "#FFF5F5",
              color: "#d40027",
              fontSize: 12.5,
              fontWeight: 700,
              cursor: !sdkReady || locating ? "not-allowed" : "pointer",
            }}
          >
            {locating ? "Detecting..." : "Use Current Location"}
          </button>
        </div>
      </div>

      <div style={{ position: "relative", width: "100%", height: 280 }}>
        <div
          ref={mapContainerRef}
          style={{
            width: "100%",
            height: 280,
            borderRadius: 10,
            overflow: "hidden",
            background: "#F3F4F6",
            border: "1px solid #E5E7EB",
          }}
        />
        {!sdkReady && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "rgba(249, 250, 251, 0.9)",
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 600,
              color: "#4B5563",
            }}
          >
            Loading Google Maps...
          </div>
        )}
      </div>

      {candidates.length > 1 && (
        <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
          {candidates.map((c, idx) => (
            <button
              key={`${c.lat}-${c.lng}-${idx}`}
              type="button"
              onClick={() => {
                skipNextAutoGeocodeRef.current = true
                lastGeocodedQueryRef.current = c.formattedAddress
                moveMarker(c.lat, c.lng, 16)
                setPinnedCoords({ lat: c.lat, lng: c.lng, formattedAddress: c.formattedAddress })
                setCandidates([])
                setStatusMsg(null)
                onAddressResolved(c.resolved)
              }}
              style={{
                textAlign: "left",
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid #E5E7EB",
                background: "#F9FAFB",
                fontSize: 12.5,
                color: "#17191C",
                cursor: "pointer",
              }}
            >
              {c.formattedAddress}
            </button>
          ))}
        </div>
      )}

      {statusMsg && (
        <div
          style={{
            marginTop: 10,
            padding: "8px 12px",
            borderRadius: 8,
            fontSize: 12.5,
            fontWeight: 600,
            background:
              statusMsg.type === "error"
                ? "#FEF2F2"
                : statusMsg.type === "success"
                  ? "#ECFDF5"
                  : "#EFF6FF",
            color:
              statusMsg.type === "error"
                ? "#DC2626"
                : statusMsg.type === "success"
                  ? "#059669"
                  : "#1D4ED8",
            border: `1px solid ${
              statusMsg.type === "error"
                ? "#FECACA"
                : statusMsg.type === "success"
                  ? "#A7F3D0"
                  : "#BFDBFE"
            }`,
          }}
        >
          {statusMsg.text}
        </div>
      )}

      <div
        style={{
          marginTop: 12,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ fontSize: 12, color: confirmed ? "#059669" : "#6B7280", fontWeight: confirmed ? 700 : 500 }}>
          {pinnedCoords
            ? confirmed
              ? `Confirmed location (${pinnedCoords.lat.toFixed(5)}, ${pinnedCoords.lng.toFixed(5)})`
              : `Selected pin: ${pinnedCoords.lat.toFixed(5)}, ${pinnedCoords.lng.toFixed(5)}`
            : "Drop a pin or locate your address to save coordinates"}
        </div>

        <button
          type="button"
          disabled={!pinnedCoords}
          onClick={() => {
            if (!pinnedCoords) return
            onConfirmLocation(pinnedCoords)
            setStatusMsg({
              type: "success",
              text: "Delivery location confirmed.",
            })
          }}
          style={{
            padding: "9px 16px",
            borderRadius: 8,
            border: "none",
            background: pinnedCoords ? (confirmed ? "#059669" : "#17191C") : "#D1D5DB",
            color: "#FFFFFF",
            fontSize: 12.5,
            fontWeight: 700,
            cursor: pinnedCoords ? "pointer" : "not-allowed",
          }}
        >
          {confirmed ? "Location Confirmed ✓" : "Confirm Delivery Location"}
        </button>
      </div>
    </div>
  )
}
