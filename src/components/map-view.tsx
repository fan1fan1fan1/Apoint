import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { CITIES } from '@/data/cities';
import {
  getOfflineConfig,
  readLeafletAssets,
  setLastViewport,
  type OfflineMapConfig,
} from '@/data/offline-map';
import { VISIT_TYPE_COLOR } from '@/data/types';
import type { City, Visit, VisitType } from '@/data/types';

export type MapViewHandle = {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  setUserLocation: (lat: number, lng: number) => void;
  /** 点亮状态变化：按类型显示不同颜色，途经只打点 */
  setCityLit: (cityId: string, lit: boolean, type?: VisitType) => void;
  /** 选择模式（鼠标）：点地区变蓝框，无其他互动 */
  setSelectMode: (on: boolean) => void;
  /** 显示精度：低精度时最低只显示到城市 */
  setAccuracy: (low: boolean) => void;
  /** 清除蓝色选中框 */
  clearSelect: () => void;
};

type MapViewProps = {
  visits: Visit[];
  /** 仅看点亮：弱化底图与未点亮点，突出已点亮区域 */
  onlyVisited: boolean;
  /** 鼠标选择模式 */
  selectMode: boolean;
  /** 显示精度：低精度只显示到城市 */
  lowAccuracy?: boolean;
  onCityTap: (city: City) => void;
  onRegionChange?: (name: string) => void;
  onMapInteract?: () => void;
};

const MAP_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<!--LEAFLET_ASSETS-->
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; }
  #map { width: 100%; height: 100%; background: #B5D8F0; touch-action: none; }
  .leaflet-container { font-family: -apple-system, system-ui, sans-serif; touch-action: none; }
  .leaflet-control-zoom { border: none !important; box-shadow: 0 2px 8px rgba(0,0,0,0.18) !important; border-radius: 10px !important; overflow: hidden; }
  .leaflet-control-zoom a { background: #fff !important; color: #1E293B !important; border: none !important; width: 34px !important; height: 34px !important; line-height: 34px !important; }

  .visited-marker { width: 28px; height: 28px; position: relative; }
  .visited-marker .glow {
    position: absolute; top: 50%; left: 50%;
    width: 16px; height: 16px; border-radius: 50%;
    background: rgba(251,191,36,0.35);
    transform: translate(-50%,-50%);
    animation: visited-pulse 2.2s ease-out infinite;
  }
  .visited-marker .core {
    position: absolute; top: 50%; left: 50%;
    transform: translate(-50%,-50%);
    width: 14px; height: 14px; border-radius: 50%;
    background: linear-gradient(135deg, #FBBF24, #F59E0B);
    border: 2.5px solid #fff;
    box-shadow: 0 0 8px rgba(245,158,11,0.8), 0 1px 3px rgba(0,0,0,0.25);
    z-index: 2;
  }
  @keyframes visited-pulse {
    0% { transform: translate(-50%,-50%) scale(1); opacity: 0.7; }
    100% { transform: translate(-50%,-50%) scale(3); opacity: 0; }
  }

  .city-dot {
    width: 9px; height: 9px; border-radius: 50%;
    background: #64748B; border: 1.5px solid #fff;
    box-shadow: 0 1px 3px rgba(0,0,0,0.25);
    opacity: 0.55; cursor: pointer;
  }

  .locate-marker { width: 26px; height: 26px; position: relative; }
  .locate-marker .locate-glow {
    position: absolute; top: 50%; left: 50%;
    width: 18px; height: 18px; border-radius: 50%;
    background: rgba(14,165,233,0.3);
    transform: translate(-50%,-50%);
    animation: locate-pulse 2s ease-out infinite;
  }
  .locate-marker .locate-core {
    position: absolute; top: 50%; left: 50%;
    transform: translate(-50%,-50%);
    width: 16px; height: 16px; border-radius: 50%;
    background: #0EA5E9; border: 3px solid #fff;
    box-shadow: 0 0 8px rgba(14,165,233,0.9);
    z-index: 2;
  }
  @keyframes locate-pulse {
    0% { transform: translate(-50%,-50%) scale(1); opacity: 0.8; }
    100% { transform: translate(-50%,-50%) scale(3.2); opacity: 0; }
  }

  /* 仅看点亮：弱化底图 + 未点亮点，已点亮保持鲜艳 */
  .only-mode .leaflet-tile-pane { filter: saturate(0.22) brightness(1.04) opacity(0.78); }
  .only-mode .city-dot { opacity: 0.1; }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function() {
  // ---------- WGS84 -> GCJ02（高德坐标系） ----------
  function transformLat(x, y) {
    var ret = -100.0 + 2.0*x + 3.0*y + 0.2*y*y + 0.1*x*y + 0.2*Math.sqrt(Math.abs(x));
    ret += (20.0*Math.sin(6.0*x*Math.PI) + 20.0*Math.sin(2.0*x*Math.PI)) * 2.0/3.0;
    ret += (20.0*Math.sin(y*Math.PI) + 40.0*Math.sin(y/3.0*Math.PI)) * 2.0/3.0;
    ret += (160.0*Math.sin(y/12.0*Math.PI) + 320*Math.sin(y*Math.PI/30.0)) * 2.0/3.0;
    return ret;
  }
  function transformLng(x, y) {
    var ret = 300.0 + x + 2.0*y + 0.1*x*x + 0.1*x*y + 0.1*Math.sqrt(Math.abs(x));
    ret += (20.0*Math.sin(6.0*x*Math.PI) + 20.0*Math.sin(2.0*x*Math.PI)) * 2.0/3.0;
    ret += (20.0*Math.sin(x*Math.PI) + 40.0*Math.sin(x/3.0*Math.PI)) * 2.0/3.0;
    ret += (150.0*Math.sin(x/12.0*Math.PI) + 300.0*Math.sin(x/30.0*Math.PI)) * 2.0/3.0;
    return ret;
  }
  function wgs2gcj(lng, lat) {
    if (lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271) return [lng, lat];
    var a = 6378245.0, ee = 0.00669342162296594323;
    var dLat = transformLat(lng-105.0, lat-35.0);
    var dLng = transformLng(lng-105.0, lat-35.0);
    var radLat = lat/180.0*Math.PI;
    var magic = Math.sin(radLat);
    magic = 1 - ee*magic*magic;
    var sqrtMagic = Math.sqrt(magic);
    dLat = (dLat*180.0)/((a*(1-ee))/(magic*sqrtMagic)*Math.PI);
    dLng = (dLng*180.0)/(a/sqrtMagic*Math.cos(radLat)*Math.PI);
    return [lng+dLng, lat+dLat];
  }

  function post(obj) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(obj));
  }
  function plainCity(c) {
    return { id: c.id, name: c.name, country: c.country, province: c.province || '', adcode: c.adcode || 0, lat: c.lat, lng: c.lng };
  }

  var map = L.map('map', {
    zoomControl: true,
    attributionControl: false,
    minZoom: 2,
    maxZoom: 18,
    worldCopyJump: true,
    zoomSnap: 0.5,
    // 手机上只要「单指拖动平移 + 双指缩放」。
    // 双击缩放必须关掉：快速点一下再横向拖动会被识别成双击缩放，表现成单指滑动在变大变小。
    doubleClickZoom: false,
    boxZoom: false,
    scrollWheelZoom: false,
    touchZoom: true,
    dragging: true,
  }).setView([34.5, 108], 4);

  // ---------- 离线缓存：有本地瓦片优先用本地，缺了再走网络 ----------
  var offlineCfg = window.__APOINT_OFFLINE__ || null;
  window.setOfflineConfig = function(cfg) { offlineCfg = cfg || null; };
  function localTile(z, x, y) {
    if (!offlineCfg || !offlineCfg.dir) return null;
    if (z < offlineCfg.zmin || z > offlineCfg.zmax) return null;
    return offlineCfg.dir + '/tiles/' + z + '/' + x + '/' + y + '.jpg';
  }
  function netTile(z, x, y) {
    var s = 1 + ((x + y) % 4);
    return 'https://webrd0' + s + '.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x=' + x + '&y=' + y + '&z=' + z;
  }

  // 高德彩色底图（绿色陆地、蓝色海洋、中文注记，国内可访问）
  var baseLayer = L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
    subdomains: ['1','2','3','4'],
    maxZoom: 18,
  });
  var netGetTileUrl = baseLayer.getTileUrl.bind(baseLayer);
  baseLayer.getTileUrl = function(coords) {
    return localTile(coords.z, coords.x, coords.y) || netGetTileUrl(coords);
  };
  // 本地文件缺失时回退到网络
  baseLayer.on('tileerror', function(e) {
    var img = e.tile;
    if (img && !img.__netRetry && img.src.indexOf('file:') === 0) {
      img.__netRetry = true;
      img.src = netTile(e.coords.z, e.coords.x, e.coords.y);
    }
  });
  baseLayer.addTo(map);

  var cities = [];
  var visitedMap = {};   // cityId -> { type, color }
  var markerLayer = L.layerGroup().addTo(map);
  var boundaryLayer = L.layerGroup().addTo(map);   // 点亮金色范围
  var selectLayer = L.layerGroup().addTo(map);     // 鼠标模式蓝色选中框
  var provinceLayer = L.layerGroup().addTo(map);   // 省界
  var locateMarker = null;
  var boundaryCache = {};
  var provCityCache = {};      // 省 adcode -> 该省城市边界 GeoJSON
  var provinceGeo = null;      // 全国省界 GeoJSON
  var markerById = {};
  var selectMode = false;

  // ---------- 行政区 GeoJSON（DataV，GCJ-02，与高德底图匹配） ----------
  // 离线模式下先读本地缓存文件，读不到再走网络
  function tryJson(url) {
    return fetch(url).then(function(r) { return r.json(); });
  }
  function fetchGeo(rel, remote, cb) {
    var local = (offlineCfg && offlineCfg.boundaries && offlineCfg.dir)
      ? offlineCfg.dir + '/boundary/' + rel
      : null;
    if (!local) {
      tryJson(remote).then(cb).catch(function() { cb(null); });
      return;
    }
    tryJson(local).then(cb).catch(function() {
      tryJson(remote).then(cb).catch(function() { cb(null); });
    });
  }
  function fetchBoundary(adcode, cb) {
    if (boundaryCache[adcode]) { cb(boundaryCache[adcode]); return; }
    fetchGeo(adcode + '.json', 'https://geo.datav.aliyun.com/areas_v3/bound/' + adcode + '.json', function(g) {
      if (g) boundaryCache[adcode] = g;
      cb(g);
    });
  }
  function loadProvCities(adcode, cb) {
    if (provCityCache[adcode]) { cb(provCityCache[adcode]); return; }
    fetchGeo(adcode + '_full.json', 'https://geo.datav.aliyun.com/areas_v3/bound/' + adcode + '_full.json', function(g) {
      if (g) provCityCache[adcode] = g;
      cb(g);
    });
  }
  fetchGeo('100000_full.json', 'https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json', function(geo) {
    if (!geo) return;
    provinceGeo = geo;
    drawProvinceOutlines();
  });

  // ---------- 点在多边形内判断（射线法） ----------
  function pip(pt, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  function hitFeature(lng, lat, geo) {
    if (!geo || !geo.features) return null;
    var pt = [lng, lat];
    for (var k = 0; k < geo.features.length; k++) {
      var g = geo.features[k].geometry;
      if (!g) continue;
      var hit = false;
      if (g.type === 'Polygon') {
        hit = pip(pt, g.coordinates[0]);
      } else if (g.type === 'MultiPolygon') {
        for (var m = 0; m < g.coordinates.length; m++) {
          if (pip(pt, g.coordinates[m][0])) { hit = true; break; }
        }
      }
      if (hit) return geo.features[k];
    }
    return null;
  }
  function cityByAdcode(adcode) {
    if (!adcode) return null;
    for (var i = 0; i < cities.length; i++) {
      if (cities[i].adcode === adcode) return cities[i];
    }
    return null;
  }

  function visitedIcon(type, color) {
    var c = color || '#F59E0B';
    var isTransit = type === 'transit';
    if (isTransit) {
      return L.divIcon({
        className: '',
        html: '<div style="width:14px;height:14px;border-radius:50%;background:' + c + ';border:2px solid #fff;box-shadow:0 0 6px ' + c + '88;"></div>',
        iconSize: [14, 14], iconAnchor: [7, 7],
      });
    }
    return L.divIcon({
      className: '',
      html: '<div class="visited-marker" style="--vc:' + c + '"><div class="glow" style="background:' + c + '55"></div><div class="core" style="background:' + c + '"></div></div>',
      iconSize: [28, 28], iconAnchor: [14, 14],
    });
  }
  function dotIcon() {
    return L.divIcon({
      className: '',
      html: '<div class="city-dot"></div>',
      iconSize: [9, 9], iconAnchor: [4.5, 4.5],
    });
  }

  function tapCity(city) {
    post({ type: 'cityTap', city: plainCity(city) });
  }

  // ---------- 显示精度：默认 / 低精度（最低只显示到城市） ----------
  var lowAccuracy = false;
  function cityById(id) {
    for (var i = 0; i < cities.length; i++) {
      if (cities[i].id === id) return cities[i];
    }
    return null;
  }
  function drawProvinceOutlines() {
    if (lowAccuracy || !provinceGeo || provinceLayer.getLayers().length > 0) return;
    L.geoJSON(provinceGeo, {
      style: { color: '#94A3B8', weight: 1, opacity: 0.5, fill: false },
      interactive: false,
    }).addTo(provinceLayer);
  }
  function applyAccuracy() {
    // 高德瓦片 z7 只标地级市，z8 就开始出现县/区（江阴市、长兴县、相城区…），
    // 所以低精度必须卡在 7，多一级就漏出县级地名。
    map.setMaxZoom(lowAccuracy ? 7 : 18);
    if (lowAccuracy) {
      if (map.getZoom() > 7) map.setZoom(7);
      provinceLayer.clearLayers();
      boundaryLayer.clearLayers();
    } else {
      drawProvinceOutlines();
      for (var id in visitedMap) {
        var c = cityById(id);
        if (c) loadCityBoundary(c);
      }
    }
  }
  window.setAccuracy = function(low) {
    lowAccuracy = !!low;
    applyAccuracy();
  };

  // ---------- 点亮城市的金色行政范围 ----------
  function loadCityBoundary(city) {
    if (!city.adcode) return;
    if (lowAccuracy) return; // 低精度只显示到城市，不画行政区范围
    fetchBoundary(city.adcode, function(geo) { if (geo) drawCityBoundary(city, geo); });
  }
  function drawCityBoundary(city, geo) {
    for (var i = 0; i < boundaryLayer.getLayers().length; i++) {
      if (boundaryLayer.getLayers()[i].cityId === city.id) return; // 已绘制
    }
    var layer = L.geoJSON(geo, {
      style: { color: '#F59E0B', weight: 2, opacity: 0.95, fillColor: '#FBBF24', fillOpacity: 0.28 },
    });
    layer.cityId = city.id;
    layer.on('click', function(e) {
      L.DomEvent.stopPropagation(e);
      if (selectMode) selectCity(city); else tapCity(city);
    });
    layer.addTo(boundaryLayer);
  }
  function removeCityBoundary(cityId) {
    var rm = [];
    boundaryLayer.eachLayer(function(l) { if (l.cityId === cityId) rm.push(l); });
    rm.forEach(function(l) { boundaryLayer.removeLayer(l); });
  }

  // ---------- 鼠标选择模式：蓝色选中框 ----------
  var BLUE = { color: '#0EA5E9', weight: 2.5, opacity: 0.95, fillColor: '#3B82F6', fillOpacity: 0.14 };
  function clearSelect() { selectLayer.clearLayers(); }
  function selectCity(city) {
    clearSelect();
    if (city.adcode) {
      fetchBoundary(city.adcode, function(geo) {
        if (geo) L.geoJSON(geo, { style: BLUE }).addTo(selectLayer);
        else L.circle([city.glat, city.glng], { radius: 150000, ...BLUE }).addTo(selectLayer);
      });
    } else {
      L.circle([city.glat, city.glng], { radius: 150000, color: BLUE.color, weight: BLUE.weight, opacity: BLUE.opacity, fillColor: BLUE.fillColor, fillOpacity: BLUE.fillOpacity }).addTo(selectLayer);
    }
  }
  function isMunicipality(adcode) {
    return adcode === 110000 || adcode === 120000 || adcode === 310000 || adcode === 500000 || adcode === 810000 || adcode === 820000;
  }
  // 把点击坐标解析成城市：先看落在哪个市的行政边界内，解析不到就取附近最近的城市
  function resolveCityByPoint(lng, lat, cb) {
    if (provinceGeo) {
      var pf = hitFeature(lng, lat, provinceGeo);
      if (pf) {
        var p = pf.properties;
        if (isMunicipality(p.adcode)) {
          cb(cityByAdcode(p.adcode));
          return;
        }
        loadProvCities(p.adcode, function(full) {
          var f = full ? hitFeature(lng, lat, full) : null;
          var target = null;
          if (f) {
            target = cityByAdcode(f.properties.adcode);
            if (!target) {
              for (var i = 0; i < cities.length; i++) {
                if (cities[i].name === f.properties.name) { target = cities[i]; break; }
              }
            }
          }
          if (!target) {
            var n = nearestCity(lng, lat);
            if (n && n.distKm <= 100) target = n.city;
          }
          cb(target);
        });
        return;
      }
    }
    var nb = nearestCity(lng, lat);
    cb(nb && nb.distKm <= 200 ? nb.city : null);
  }

  function selectRegionByPoint(lng, lat) {
    clearSelect();
    resolveCityByPoint(lng, lat, function(target) {
      if (target) selectCity(target);
    });
  }

  // ---------- 最近城市（国外区域名兜底） ----------
  function nearestCity(lng, lat) {
    var best = null, bestD = Infinity;
    for (var i = 0; i < cities.length; i++) {
      var c = cities[i];
      var dlat = c.glat - lat;
      var dlng = (c.glng - lng) * Math.cos(lat * Math.PI / 180);
      var d = dlat*dlat + dlng*dlng;
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) return null;
    return { city: best, distKm: Math.sqrt(bestD) * 111 };
  }
  function nearestRegionName(lng, lat) {
    var r = nearestCity(lng, lat);
    if (!r) return '';
    var c = r.city;
    var z = map.getZoom();
    var threshold = z <= 3 ? 900 : z <= 6 ? 400 : 150;
    if (r.distKm > threshold) return '';
    if (c.country === '中国' && c.province && c.province !== c.name) return c.province + ' ' + c.name;
    return c.name;
  }

  // ---------- 顶部当前地区：省/市多边形精确命中 ----------
  function postRegion() {
    var c = map.getCenter();
    if (provinceGeo) {
      var f = hitFeature(c.lng, c.lat, provinceGeo);
      if (f) {
        var p = f.properties;
        if (map.getZoom() < 5) { post({ type: 'region', name: p.name }); return; }
        loadProvCities(p.adcode, function(full) {
          var cf = full ? hitFeature(c.lng, c.lat, full) : null;
          var nm = cf && cf.properties.name && cf.properties.name !== p.name
            ? p.name + ' ' + cf.properties.name
            : p.name;
          post({ type: 'region', name: nm });
        });
        return;
      }
    }
    var n = nearestRegionName(c.lng, c.lat);
    if (n) post({ type: 'region', name: n });
  }

  function applyZoomVisibility() {
    var z = map.getZoom();
    markerLayer.eachLayer(function(m) {
      var el = m.getElement && m.getElement();
      if (!el) return;
      if (m.isVisited || z >= 5) el.style.display = '';
      else el.style.display = 'none';
    });
  }

  window.renderMarkers = function(dataStr) {
    var data = JSON.parse(dataStr);
    visitedMap = {};
    data.visitedIds.forEach(function(item) { visitedMap[item.id] = { type: item.type || 'travel', color: item.color || '#F59E0B' }; });

    document.getElementById('map').classList.toggle('only-mode', !!data.onlyVisited);

    cities = data.cities.map(function(c) {
      var gcj = wgs2gcj(c.lng, c.lat);
      return Object.assign({}, c, { glng: gcj[0], glat: gcj[1] });
    });

    markerLayer.clearLayers();
    markerById = {};
    clearSelect();

    cities.forEach(function(city) {
      var info = visitedMap[city.id];
      var isVisited = !!info;
      var isTransit = isVisited && info.type === 'transit';
      var marker = L.marker([city.glat, city.glng], {
        icon: isVisited ? visitedIcon(info.type, info.color) : dotIcon(),
        zIndexOffset: isVisited ? 200 : 10,
      });
      marker.cityId = city.id;
      marker.cityRef = city;
      marker.isVisited = isVisited;
      marker.on('click', function(e) {
        L.DomEvent.stopPropagation(e);
        if (selectMode) selectCity(city); else tapCity(city);
      });
      marker.addTo(markerLayer);
      markerById[city.id] = marker;

      // 途经城市不加载行政边界（只打点）
      if (isVisited && !isTransit && city.adcode) loadCityBoundary(city);
    });
    applyZoomVisibility();

    // 数据就绪后主动解析一次当前地区
    setTimeout(function() { postRegion(); }, 200);
  };

  window.setCityLit = function(cityId, lit, type, color) {
    var m = markerById[cityId];
    if (!m) return;
    m.isVisited = lit;
    if (lit) {
      var t = type || 'travel';
      var c = color || '#F59E0B';
      m.setIcon(visitedIcon(t, c));
      if (t !== 'transit' && m.cityRef && m.cityRef.adcode) loadCityBoundary(m.cityRef);
      else removeCityBoundary(cityId);
    } else {
      m.setIcon(dotIcon());
      removeCityBoundary(cityId);
    }
    m.setZIndexOffset(lit ? 200 : 10);
  };

  window.setSelectMode = function(on) {
    selectMode = !!on;
    if (!on) clearSelect();
  };
  window.clearSelect = clearSelect;

  window.flyToCity = function(lat, lng, zoom) {
    var gcj = wgs2gcj(lng, lat);
    // 容器尺寸可能在页面切换后变化，先校正再飞，否则可能跳偏
    map.invalidateSize();
    map.flyTo([gcj[1], gcj[0]], zoom || 11, { duration: 1.2 });
  };

  window.setUserLocation = function(lat, lng) {
    var gcj = wgs2gcj(lng, lat);
    if (locateMarker) map.removeLayer(locateMarker);
    locateMarker = L.marker([gcj[1], gcj[0]], {
      icon: L.divIcon({
        className: '',
        html: '<div class="locate-marker"><div class="locate-glow"></div><div class="locate-core"></div></div>',
        iconSize: [26,26], iconAnchor: [13,13],
      }),
      interactive: false, zIndexOffset: 800,
    }).addTo(map);
  };

  map.on('click', function(e) {
    if (selectMode) { selectRegionByPoint(e.latlng.lng, e.latlng.lat); return; }
    // 普通模式：点在城市行政范围内（含瓦片上的城市名）就打开该城市
    resolveCityByPoint(e.latlng.lng, e.latlng.lat, function(target) {
      if (target) tapCity(target);
      else post({ type: 'mapTap' });
    });
  });
  map.on('movestart', function() { if (!selectMode) post({ type: 'mapMove' }); });
  map.on('zoomend', applyZoomVisibility);
  map.on('moveend', function() {
    setTimeout(postRegion, 350);
    var b = map.getBounds();
    post({
      type: 'viewport',
      bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()],
      zoom: map.getZoom(),
    });
  });

  function ready() { post({ type: 'ready' }); }
  if (window.ReactNativeWebView) ready();
  else window.addEventListener('load', ready);
})();
<\/script>
</body>
</html>`;

const CDN_CSS =
  '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">';
const CDN_JS =
  '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"><\/script>';

/** 把 Leaflet 资源、离线配置注入页面模板：有本地缓存就内联，没有就走 CDN */
function buildMapHtml(
  offline: OfflineMapConfig | null,
  assets: { js: string; css: string } | null,
) {
  const parts: string[] = [];
  if (offline) {
    parts.push(`<script>window.__APOINT_OFFLINE__ = ${JSON.stringify(offline)};<\/script>`);
  }
  parts.push(assets ? `<style>${assets.css}</style>` : CDN_CSS);
  parts.push(assets ? `<script>${assets.js}<\/script>` : CDN_JS);
  // 用 split/join 避免源码里的 $ 被当成替换模式
  return MAP_HTML.split('<!--LEAFLET_ASSETS-->').join(parts.join('\n'));
}

export const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(
  { visits, onlyVisited, selectMode, lowAccuracy, onCityTap, onRegionChange, onMapInteract },
  ref,
) {
  const webviewRef = useRef<WebView>(null);
  const isReady = useRef(false);
  const pending = useRef<string[]>([]);
  const [page, setPage] = useState<{ uri?: string; html?: string } | null>(null);

  // 生成地图页面：安卓/iOS 写到本地文件再加载（file:// 页面才能读本地瓦片和边界）
  useEffect(() => {
    let alive = true;
    (async () => {
      const cfg = await getOfflineConfig();
      const assets = cfg ? await readLeafletAssets() : null;
      if (!alive) return;
      const html = buildMapHtml(cfg, assets);

      if (Platform.OS === 'web' || !FileSystem.documentDirectory) {
        setPage({ html });
        return;
      }
      try {
        const dir = `${FileSystem.documentDirectory}map-page/`;
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
        const uri = `${dir}index.html`;
        await FileSystem.writeAsStringAsync(uri, html);
        if (alive) setPage({ uri });
      } catch {
        if (alive) setPage({ html });
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const visitedData = useMemo(() => {
    // 同一城市可能有多条足迹，取最新的类型
    const map = new Map<string, VisitType>();
    for (const v of visits) {
      if (v.cityId) map.set(v.cityId, v.type ?? 'travel');
    }
    return Array.from(map.entries()).map(([id, type]) => ({
      id,
      type,
      color: VISIT_TYPE_COLOR[type] ?? VISIT_TYPE_COLOR.travel,
    }));
  }, [visits]);

  const inject = useCallback((script: string) => {
    if (isReady.current && webviewRef.current) {
      webviewRef.current.injectJavaScript(script);
    } else {
      pending.current.push(script);
    }
  }, []);

  useEffect(() => {
    const payload = JSON.stringify({ cities: CITIES, visitedIds: visitedData, onlyVisited });
    inject('window.renderMarkers(' + JSON.stringify(payload) + ');');
  }, [visitedData, onlyVisited, inject]);

  useEffect(() => {
    inject('window.setSelectMode(' + (selectMode ? 'true' : 'false') + ');');
  }, [selectMode, inject]);

  useEffect(() => {
    inject('window.setAccuracy(' + (lowAccuracy ? 'true' : 'false') + ');');
  }, [lowAccuracy, inject]);

  useImperativeHandle(
    ref,
    () => ({
      flyTo: (lat: number, lng: number, zoom?: number) => {
        inject('window.flyToCity(' + lat + ', ' + lng + ', ' + (zoom ?? 11) + ');');
      },
      setUserLocation: (lat: number, lng: number) => {
        inject('window.setUserLocation(' + lat + ', ' + lng + ');');
      },
      setCityLit: (cityId: string, lit: boolean, type?: VisitType) => {
        const t = type ?? 'travel';
        const c = VISIT_TYPE_COLOR[t];
        inject(
          'window.setCityLit(' +
          JSON.stringify(cityId) +
          ', ' +
          (lit ? 'true' : 'false') +
          ', ' +
          JSON.stringify(t) +
          ', ' +
          JSON.stringify(c) +
          ');',
        );
      },
      setSelectMode: (on: boolean) => {
        inject('window.setSelectMode(' + (on ? 'true' : 'false') + ');');
      },
      setAccuracy: (low: boolean) => {
        inject('window.setAccuracy(' + (low ? 'true' : 'false') + ');');
      },
      clearSelect: () => {
        inject('window.clearSelect();');
      },
    }),
    [inject],
  );

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(e.nativeEvent.data);
        if (msg.type === 'ready') {
          isReady.current = true;
          pending.current.forEach((s) => webviewRef.current?.injectJavaScript(s));
          pending.current = [];
        } else if (msg.type === 'cityTap') {
          onCityTap(msg.city as City);
        } else if (msg.type === 'region') {
          onRegionChange?.(msg.name as string);
        } else if (msg.type === 'mapMove' || msg.type === 'mapTap') {
          onMapInteract?.();
        } else if (msg.type === 'viewport') {
          setLastViewport({
            bbox: msg.bbox as [number, number, number, number],
            zoom: msg.zoom as number,
          });
        }
      } catch {
        // 忽略解析错误
      }
    },
    [onCityTap, onRegionChange, onMapInteract],
  );

  return (
    <View style={styles.container}>
      {page && (
        <WebView
          ref={webviewRef}
          source={page.uri ? { uri: page.uri } : { html: page.html ?? '' }}
          onMessage={onMessage}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['*']}
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          mixedContentMode="always"
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  webview: { flex: 1, backgroundColor: '#B5D8F0' },
});
