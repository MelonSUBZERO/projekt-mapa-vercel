"use client";

import dynamic from "next/dynamic";

const MapLoader = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="map-loading">Ladowanie mapy...</div>,
});

export default MapLoader;
