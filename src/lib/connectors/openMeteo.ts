export interface WeatherForecastResult {
  provider: string;
  providerUrl: string;
  updatedAt: string;
  latitude: number;
  longitude: number;
  current: {
    temperatureC: number;
    humidityPct: number;
    windSpeedKmh: number;
    precipitationMm: number;
    weatherCode: number;
    conditionHi: string;
    conditionEn: string;
  };
  daily: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    rainMm: number;
    precipProbPct: number;
    windMaxKmh: number;
    weatherCode: number;
    conditionHi: string;
  }>;
  alertsHi: Array<{ severity: "high" | "medium" | "info"; title: string; message: string }>;
  advisoriesHi: {
    irrigation: string;
    harvesting: string;
    spraying: string;
  };
}

function wmoToHindi(code: number): { hi: string; en: string } {
  if (code === 0) return { hi: "साफ आसमान", en: "Clear sky" };
  if (code <= 3) return { hi: "आंशिक बादल", en: "Partly cloudy" };
  if (code === 45 || code === 48) return { hi: "कोहरा / धुंध", en: "Fog" };
  if (code >= 51 && code <= 67) return { hi: "हल्की से मध्यम बारिश", en: "Rain / Drizzle" };
  if (code >= 80 && code <= 82) return { hi: "तेज बौछारें", en: "Rain showers" };
  if (code >= 95) return { hi: "आंधी और बिजली के साथ बारिश", en: "Thunderstorm" };
  return { hi: "बदली मौसम", en: "Cloudy" };
}

export async function fetchAgriWeather(lat: number, lon: number): Promise<WeatherForecastResult> {
  const safeLat = Number.isFinite(lat) ? lat : 23.2599;
  const safeLon = Number.isFinite(lon) ? lon : 77.4126;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=Asia%2FKolkata&forecast_days=7`;

  const res = await fetch(url, { next: { revalidate: 900 } });
  if (!res.ok) {
    throw new Error(`Open-Meteo API error: ${res.status}`);
  }
  const data = await res.json();
  const cur = data.current || {};
  const dailyRaw = data.daily || {};

  const daily = (dailyRaw.time || []).map((date: string, i: number) => ({
    date,
    tempMaxC: Number(dailyRaw.temperature_2m_max?.[i] ?? 0),
    tempMinC: Number(dailyRaw.temperature_2m_min?.[i] ?? 0),
    rainMm: Number(dailyRaw.precipitation_sum?.[i] ?? 0),
    precipProbPct: Number(dailyRaw.precipitation_probability_max?.[i] ?? 0),
    windMaxKmh: Number(dailyRaw.wind_speed_10m_max?.[i] ?? 0),
    weatherCode: Number(dailyRaw.weather_code?.[i] ?? 0),
    conditionHi: wmoToHindi(Number(dailyRaw.weather_code?.[i] ?? 0)).hi,
  }));

  const alertsHi: WeatherForecastResult["alertsHi"] = [];
  const maxNext3Temp = Math.max(...daily.slice(0, 3).map((d: { tempMaxC: number }) => d.tempMaxC), 0);
  const minNext3Temp = Math.min(...daily.slice(0, 3).map((d: { tempMinC: number }) => d.tempMinC), 50);
  const maxNext3Rain = Math.max(...daily.slice(0, 3).map((d: { rainMm: number }) => d.rainMm), 0);
  const maxNext3Wind = Math.max(...daily.slice(0, 3).map((d: { windMaxKmh: number }) => d.windMaxKmh), 0);

  if (maxNext3Temp >= 41) {
    alertsHi.push({
      severity: "high",
      title: "लू / अत्यधिक गर्मी चेतावनी (Heatwave Alert)",
      message: `आगामी 3 दिनों में तापमान ${maxNext3Temp.toFixed(1)}°C तक पहुंच सकता है। दोपहर में सिंचाई व खेत कार्य से बचें और फसलों में हल्की सिंचाई शाम को करें।`,
    });
  }
  if (minNext3Temp <= 5) {
    alertsHi.push({
      severity: "high",
      title: "पाला / शीतलहर चेतावनी (Frost Alert)",
      message: `न्यूनतम तापमान ${minNext3Temp.toFixed(1)}°C तक गिरने की संभावना है। चना, मसूर, सरसों और सब्जियों को पाले से बचाने के लिए शाम को हल्की सिंचाई व खेत की मेड़ पर धुआं करें।`,
    });
  }
  if (maxNext3Rain >= 20) {
    alertsHi.push({
      severity: "high",
      title: "भारी वर्षा चेतावनी (Heavy Rain Alert)",
      message: `आगामी 72 घंटों में ${maxNext3Rain.toFixed(1)} मिमी तक वर्षा संभावित है। कटी हुई फसल को सुरक्षित ढकें और खेत में जल निकासी की व्यवस्था करें।`,
    });
  }
  if (maxNext3Wind >= 25) {
    alertsHi.push({
      severity: "medium",
      title: "तेज हवा चेतावनी (Strong Wind)",
      message: `हवा की गति ${maxNext3Wind.toFixed(0)} किमी/घंटा तक रह सकती है। कीटनाशक छिड़काव स्थगित रखें।`,
    });
  }
  if (alertsHi.length === 0) {
    alertsHi.push({
      severity: "info",
      title: "मौसम सामान्य एवं खेती के अनुकूल",
      message: "आगामी 3 दिनों में कोई गंभीर मौसम चेतावनी नहीं है। स्थानीय IMD बुलेटिन भी अवश्य देखें।",
    });
  }

  const rainToday = Number(daily[0]?.rainMm ?? 0);
  const windNow = Number(cur.wind_speed_10m ?? 0);
  const cond = wmoToHindi(Number(cur.weather_code ?? 0));

  return {
    provider: "Open-Meteo (ECMWF / NOAA / DWD Integrated Model)",
    providerUrl: "https://open-meteo.com/",
    updatedAt: cur.time || new Date().toISOString(),
    latitude: safeLat,
    longitude: safeLon,
    current: {
      temperatureC: Number(cur.temperature_2m ?? 0),
      humidityPct: Number(cur.relative_humidity_2m ?? 0),
      windSpeedKmh: windNow,
      precipitationMm: Number(cur.precipitation ?? 0),
      weatherCode: Number(cur.weather_code ?? 0),
      conditionHi: cond.hi,
      conditionEn: cond.en,
    },
    daily,
    alertsHi,
    advisoriesHi: {
      irrigation:
        rainToday >= 5
          ? "आज/कल वर्षा की संभावना है, इसलिए अभी सिंचाई रोकें और पानी बचाएं।"
          : minNext3Temp <= 6
          ? "कम तापमान व पाला जोखिम के कारण शाम के समय हल्की सिंचाई लाभदायक रहेगी।"
          : "मौसम शुष्क है; फसल की अवस्था (क्रांतिक सिंचाई अवस्था) अनुसार सुबह या शाम को सिंचाई करें।",
      harvesting:
        maxNext3Rain >= 5
          ? "आगामी 3 दिनों में बारिश संभावित है। पकी हुई फसल की कटाई या मड़ाई सुरक्षित मौसम देखकर ही करें व अनाज को तिरपाल से ढकें।"
          : "आगामी 3 दिनों में बारिश की कम संभावना है; पकी फसल की कटाई एवं धूप में सुखाने के लिए समय अनुकूल है।",
      spraying:
        windNow > 15 || rainToday >= 2
          ? "तेज हवा या बारिश की संभावना के कारण अभी कीटनाशक/उर्वरक छिड़काव (स्प्रे) न करें।"
          : "हवा शांत और मौसम सूखा है; सुबह या शाम को सुरक्षित छिड़काव किया जा सकता है।",
    },
  };
}
