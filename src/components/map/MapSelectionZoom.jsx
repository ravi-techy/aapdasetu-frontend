import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";

const collectPositions = (coordinates, positions) => {
    if (!Array.isArray(coordinates)) {
        return;
    }

    if (
        coordinates.length >= 2 &&
        Number.isFinite(coordinates[0]) &&
        Number.isFinite(coordinates[1])
    ) {
        positions.push([coordinates[1], coordinates[0]]);
        return;
    }

    coordinates.forEach((coordinate) =>
        collectPositions(coordinate, positions)
    );
};

const getFeatureBounds = (feature) => {
    const geometry = feature?.geometry;
    const positions = [];

    if (geometry?.type === "GeometryCollection") {
        geometry.geometries?.forEach((item) => {
            collectPositions(item?.coordinates, positions);
        });
    } else {
        collectPositions(geometry?.coordinates, positions);
    }

    if (!positions.length) {
        return null;
    }

    const bounds = L.latLngBounds(positions);
    return bounds.isValid() ? bounds : null;
};

export default function MapSelectionZoom({
    feature,
    selectionKey,
    enabled = true,
    defaultCenter,
    defaultZoom,
    resetWhenEmpty = false,
}) {
    const map = useMap();
    const lastSelectionKey = useRef(null);

    useEffect(() => {
        if (!enabled) {
            return;
        }

        const bounds = getFeatureBounds(feature);

        if (bounds) {
            map.fitBounds(bounds, {
                padding: [24, 24],
                maxZoom: 12,
            });
            lastSelectionKey.current = selectionKey;
            return;
        }

        if (
            resetWhenEmpty &&
            selectionKey == null &&
            lastSelectionKey.current != null
        ) {
            map.setView(defaultCenter, defaultZoom);
            lastSelectionKey.current = null;
        }
    }, [
        defaultCenter,
        defaultZoom,
        enabled,
        feature,
        map,
        resetWhenEmpty,
        selectionKey,
    ]);

    return null;
}
