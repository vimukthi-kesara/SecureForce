
import { useEffect, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";

import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const defaultIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = defaultIcon;

interface LocationResult {
  latitude: number;
  longitude: number;
  address: string;
}

interface SearchResult {
  lat: string;
  lon: string;
  display_name: string;
  place_id: number;
}

interface LocationPickerProps {
  onLocationSelect: (location: LocationResult) => void;
  initialPosition?: [number, number];
}

function MapClickHandler({
  onSelect,
}: {
  onSelect: (position: [number, number]) => void;
}) {
  useMapEvents({
    click(event) {
      onSelect([event.latlng.lat, event.latlng.lng]);
    },
  });

  return null;
}

function MapRecenter({
  position,
}: {
  position: [number, number];
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(position, 16);
  }, [map, position]);

  return null;
}

export default function LocationPicker({
  onLocationSelect,
  initialPosition = [7.8731, 80.7718],
}: LocationPickerProps) {
  const [position, setPosition] =
    useState<[number, number]>(initialPosition);

  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectLocation = (
    lat: number,
    lon: number,
    address: string
  ) => {
    const newPosition: [number, number] = [lat, lon];

    setPosition(newPosition);
    setSelectedAddress(address);

    onLocationSelect({
      latitude: lat,
      longitude: lon,
      address,
    });
  };

  
const searchLocation = async () => {
  const searchTerm = search.trim();

  if (!searchTerm) {
    setError("Please enter a location to search.");
    return;
  }

  setLoading(true);
  setError("");
  setResults([]);

  try {
    const searchPlaces = async (query: string) => {
      const url =
        "https://nominatim.openstreetmap.org/search" +
        `?format=jsonv2&countrycodes=lk&limit=10&addressdetails=1&q=${encodeURIComponent(query)}`;

      const response = await fetch(url, {
        headers: {
          "Accept-Language": "en",
        },
      });

      if (!response.ok) {
        throw new Error("Location search failed. Please try again.");
      }

      return (await response.json()) as SearchResult[];
    };

    // First search using the exact entered term.
    let data = await searchPlaces(searchTerm);

    // If no results, try again with Sri Lanka included.
    if (data.length === 0) {
      data = await searchPlaces(`${searchTerm}, Sri Lanka`);
    }

    if (data.length === 0) {
      setError("No matching locations found. Try a more specific name.");
    } else {
      setResults(data);
    }
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to search for this location."
    );
  } finally {
    setLoading(false);
  }
};


  return (
    <div style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "12px",
        }}
      >
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") searchLocation();
          }}
          placeholder="Search a client location in Sri Lanka"
          style={{
            flex: 1,
            minWidth: 0,
            padding: "12px",
            border: "1px solid #d1d5db",
            borderRadius: "8px",
            fontSize: "14px",
          }}
        />

        <button
          type="button"
          onClick={searchLocation}
          disabled={loading}
          style={{
            padding: "10px 18px",
            border: "none",
            borderRadius: "8px",
            background: "#173b70",
            color: "#fff",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </div>

      {error && (
        <p style={{ color: "#dc2626", fontSize: "13px" }}>
          {error}
        </p>
      )}

      {results.length > 0 && (
  <div
    style={{
      position: "relative",
      zIndex: 1000,
      background: "#ffffff",
      border: "1px solid #e5e7eb",
      borderRadius: "8px",
      marginBottom: "12px",
      overflow: "visible",
      boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
    }}
  >
          {results.map((result) => (
            <button
              key={result.place_id}
              type="button"
              onClick={() =>
                selectLocation(
                  Number(result.lat),
                  Number(result.lon),
                  result.display_name
                )
              }
              style={{
                display: "block",
                width: "100%",
                padding: "12px",
                textAlign: "left",
                background: "#fff",
                border: "none",
                borderBottom: "1px solid #eee",
                cursor: "pointer",
                color: "#263445",
              }}
            >
              {result.display_name}
            </button>
          ))}
        </div>
      )}

      <div
  style={{
    position: "relative",
    zIndex: 0,
    height: "600px",
    minHeight: "600px",
    width: "100%",
    borderRadius: "10px",
    overflow: "hidden",
    border: "1px solid #d1d5db",
  }}
>
        <MapContainer
          center={position}
          zoom={7}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClickHandler
            onSelect={(coords) => {
              setPosition(coords);
              onLocationSelect({
                latitude: coords[0],
                longitude: coords[1],
                address: selectedAddress || "Map-selected location",
              });
            }}
          />

          <MapRecenter position={position} />

          <Marker position={position} />
        </MapContainer>
      </div>

      <p style={{ fontSize: "13px", color: "#64748b", marginTop: "10px" }}>
        Search for a location or click the map to place the marker.
      </p>

      <div
        style={{
          background: "#f1f5f9",
          padding: "12px",
          borderRadius: "8px",
          fontSize: "13px",
          color: "#334155",
        }}
      >
        <strong>Selected coordinates</strong>
        <p>Latitude: {position[0].toFixed(7)}</p>
        <p>Longitude: {position[1].toFixed(7)}</p>
        {selectedAddress && <p>Location: {selectedAddress}</p>}
      </div>
    </div>
  );
}
