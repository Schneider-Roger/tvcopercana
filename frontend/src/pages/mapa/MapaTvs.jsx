import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import DashboardLayout from "../../layouts/DashboardLayout";

export default function MapaTvs() {

  const [tvs, setTvs] = useState([]);

  function calcularStatus(tv) {
    if (!tv.ultimo_heartbeat) return "offline";

    const agora = new Date();
    const ultimo = new Date(tv.ultimo_heartbeat);
    const diff = (agora - ultimo) / 1000;

    if (diff < 60) return "online";
    if (diff < 180) return "alerta";
    return "offline";
  }

  async function carregarTvs() {
    const res = await fetch("http://localhost:3001/api/tvs");
    const data = await res.json();
    setTvs(data);
  }

  useEffect(() => {
    carregarTvs();
  }, []);

  function criarIcone(status) {

    let cor = "red";

    if (status === "online") cor = "green";
    if (status === "alerta") cor = "orange";

    return L.divIcon({
      html: `<div style="
        width:16px;
        height:16px;
        background:${cor};
        border-radius:50%;
        border:3px solid white;
      "></div>`,
      className: "",
    });
  }

  return (
    <DashboardLayout>

      <h1>Mapa das TVs</h1>

      <MapContainer
        center={[-21.789, -48.178]}
        zoom={7}
        style={{ height: "600px", borderRadius: "12px" }}
      >

        <TileLayer
          attribution="OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {tvs.map((tv) => {

          if (!tv.latitude || !tv.longitude) return null;

          const status = calcularStatus(tv);

          return (
            <Marker
              key={tv.id}
              position={[tv.latitude, tv.longitude]}
              icon={criarIcone(status)}
            >

              <Popup>

                <strong>{tv.nome}</strong>

                <br/>

                Local: {tv.local}

                <br/>

                Status: {status}

              </Popup>

            </Marker>
          );

        })}

      </MapContainer>

    </DashboardLayout>
  );
}