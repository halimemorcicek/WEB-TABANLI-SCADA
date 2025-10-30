import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";

import * as signalR from "@microsoft/signalr";

ChartJS.register(
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
  Legend
);

const veriTipleri = ["Bool", "Int16", "DInt", "Real"];
const API_URL = "http://85.99.123.243:5001/api/plc";

function parseBoolValue(val) {
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "string") {
    return val.toLowerCase() === "true" ? 1 : 0;
  }
  return Number(val) ? 1 : 0;
}

function App() {
  const [plcIp, setPlcIp] = useState("");
  const [intervalTime, setIntervalTime] = useState(1000);
  const chartsContainerRef = useRef();
  const [tags, setTags] = useState([]);

  // SignalR bağlantısı
  useEffect(() => {
    const connection = new signalR.HubConnectionBuilder()
      .withUrl("http://85.99.123.243:5001/plchub")
      .withAutomaticReconnect()
      .build();

    connection
      .start()
      .then(() => console.log("SignalR Bağlantısı kuruldu"))
      .catch((err) => console.error("SignalR Bağlantı hatası:", err));

    connection.on("ReceiveTagData", (updatedTag) => {
      setTags((prevTags) => {
        const index = prevTags.findIndex((t) => t.adres === updatedTag.adres);
        if (index !== -1) {
          const newTags = [...prevTags];
          newTags[index] = { ...newTags[index], ...updatedTag };
          return newTags;
        }
        return prevTags;
      });
    });

    return () => connection.stop();
  }, []);

  // DB'den tagları yükle
  useEffect(() => {
    axios
      .get(`${API_URL}/get-tags`)
      .then((res) => {
        if (res.data.length > 0) {
          setTags(
            res.data.map((t) => ({
              adres: t.adres,
              dataType: t.dataType || "Bool",
              tagAciklama: t.tagAciklama || "",
              okunanDeger: t.okunanDeger || "",
              yazilacakDeger: t.yazilacakDeger || "",
              kaydet: t.kaydet || false,
              log: [],
            }))
          );
          if (res.data[0]?.plcIp) setPlcIp(res.data[0].plcIp);
        } else {
          setTags(
            Array.from({ length: 10 }, () => ({
              adres: "",
              dataType: "Bool",
              tagAciklama: "",
              okunanDeger: "",
              yazilacakDeger: "",
              kaydet: false,
              log: [],
            }))
          );
        }
      })
      .catch(() => {
        setTags(
          Array.from({ length: 10 }, () => ({
            adres: "",
            dataType: "Bool",
            tagAciklama: "",
            okunanDeger: "",
            yazilacakDeger: "",
            kaydet: false,
            log: [],
          }))
        );
      });
  }, []);

  // PLC'den sürekli okuma
  useEffect(() => {
    if (!plcIp) return;

    const interval = setInterval(() => {
      setTags((prevTags) => {
        const updatedTags = [...prevTags];

        updatedTags.forEach((tag, index) => {
          if (tag.adres && tag.dataType) {
            axios
              .post(`${API_URL}/read`, {
                plcIp,
                address: tag.adres,
                dataType: tag.dataType,
                tagAciklama: tag.tagAciklama,
                kaydet: tag.kaydet,
              })
              .then((res) => {
                const okunanDeger = res.data.okunanDeger;

                if (tag.dataType.toLowerCase() === "bool") {
                  const boolVal = parseBoolValue(okunanDeger);
                  updatedTags[index] = {
                    ...tag,
                    okunanDeger: boolVal === 1 ? "True" : "False",
                    log: [
                      ...tag.log.slice(-49),
                      { time: new Date().toLocaleTimeString(), value: boolVal },
                    ],
                  };
                } else {
                  updatedTags[index] = {
                    ...tag,
                    okunanDeger,
                    log: [
                      ...tag.log.slice(-49),
                      { time: new Date().toLocaleTimeString(), value: parseFloat(okunanDeger) || 0 },
                    ],
                  };
                }
                setTags([...updatedTags]);
              })
              .catch((err) =>
                console.error("Okuma hatası:", err.response?.data || err.message)
              );
          }
        });

        return updatedTags;
      });
    }, intervalTime);

    return () => clearInterval(interval);
  }, [plcIp, intervalTime]);

  // Input değişimi
  const handleInputChange = (index, field, value) => {
    const updated = [...tags];
    updated[index][field] = value;
    setTags(updated);

    if (["adres", "dataType", "tagAciklama"].includes(field)) {
      axios.post(`${API_URL}/save-tag`, {
        adres: updated[index].adres,
        dataType: updated[index].dataType,
        tagAciklama: updated[index].tagAciklama,
        kaydet: updated[index].kaydet,
        plcIp: plcIp,
        okunanDeger: updated[index].okunanDeger,
      });
    }
  };

  // Yazma işlemi
  const handleWrite = (index, value) => {
    const updated = [...tags];
    updated[index].yazilacakDeger = value;
    setTags(updated);

    if (!value) return;

    axios
      .post(`${API_URL}/write`, {
        plcIp,
        address: updated[index].adres,
        dataType: updated[index].dataType,
        writeValue: value,
      })
      .then((res) => {
        updated[index].okunanDeger = res.data.okunanDeger;
        setTags(updated);
      });
  };

  // Kaydet checkbox değişimi
  const handleCheckbox = (index) => {
    const updated = [...tags];
    updated[index].kaydet = !updated[index].kaydet;
    setTags(updated);

    axios.post(`${API_URL}/save-tag`, {
      adres: updated[index].adres,
      dataType: updated[index].dataType,
      tagAciklama: updated[index].tagAciklama,
      kaydet: updated[index].kaydet,
      plcIp: plcIp,
      okunanDeger: updated[index].okunanDeger,
    });
  };

  // Silme işlemi
  const handleDelete = (index) => {
    const updated = [...tags];
    updated.splice(index, 1);
    setTags(updated);
  };

  // PDF indir
  const downloadPDF = async () => {
    const input = chartsContainerRef.current;
    const canvas = await html2canvas(input, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF("p", "mm", "a4");
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    pdf.save("plc-grafik-raporu.pdf");
  };

  // Excel indir
  const downloadExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("PLC Verileri");

    worksheet.addRow(["Açıklama", "Adres", "DataType", "Son Okunan", "Log"]);
    tags.forEach((tag) => {
      worksheet.addRow([
        tag.tagAciklama,
        tag.adres,
        tag.dataType,
        tag.okunanDeger,
        tag.log.map((l) => `${l.time}: ${l.value}`).join(", "),
      ]);
    });

    const buffer = await workbook.xlsx.writeBuffer();
    saveAs(new Blob([buffer]), "plc_verileri.xlsx");
  };

  return (
    <div style={{ padding: 20 }}>
      <h2>PLC İzleme + Yazma + Grafik + Kayıt</h2>

      <input
        type="text"
        placeholder="PLC IP adresi"
        value={plcIp}
        onChange={(e) => setPlcIp(e.target.value)}
      />
      <select onChange={(e) => setIntervalTime(Number(e.target.value))} value={intervalTime}>
        <option value={1000}>1 Saniye</option>
        <option value={5000}>5 Saniye</option>
        <option value={10000}>10 Saniye</option>
      </select>

      <button onClick={downloadPDF}>📄 PDF İndir</button>
      <button onClick={downloadExcel}>📊 Excel İndir</button>

      <table border="1" style={{ width: "100%", marginTop: 20, textAlign: "center" }}>
        <thead>
          <tr>
            <th>Açıklama</th>
            <th>Adres</th>
            <th>DataType</th>
            <th>Okunan Değer</th>
            <th>Yazılacak</th>
            <th>Kaydet</th>
            <th>İşlem</th> {/* Yeni sütun */}
          </tr>
        </thead>
        <tbody>
          {tags.map((tag, index) => (
            <tr key={index}>
              <td>
                <input
                  value={tag.tagAciklama}
                  onChange={(e) => handleInputChange(index, "tagAciklama", e.target.value)}
                />
              </td>
              <td>
                <input
                  value={tag.adres}
                  onChange={(e) => handleInputChange(index, "adres", e.target.value)}
                />
              </td>
              <td>
                <select
                  value={tag.dataType}
                  onChange={(e) => handleInputChange(index, "dataType", e.target.value)}
                >
                  {veriTipleri.map((tip) => (
                    <option key={tip}>{tip}</option>
                  ))}
                </select>
              </td>
              <td>{tag.okunanDeger}</td>
              <td>
                <input
                  value={tag.yazilacakDeger}
                  onChange={(e) => handleWrite(index, e.target.value)}
                />
              </td>
              <td>
                <input
                  type="checkbox"
                  checked={tag.kaydet}
                  onChange={() => handleCheckbox(index)}
                />
              </td>
              <td>
                <button onClick={() => handleDelete(index)}>Sil</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div ref={chartsContainerRef} style={{ marginTop: 30 }}>
        {tags
          .filter((t) => t.adres && t.log.length > 0)
          .map((tag, i) => (
            <div key={i} style={{ marginBottom: 40 }}>
              <h3>{tag.tagAciklama || `Tag ${i + 1}`}</h3>
              <Line
                data={{
                  labels: tag.log.map((l) => l.time),
                  datasets: [
                    {
                      label: "Değer",
                      data: tag.log.map((l) => l.value),
                      borderColor: "blue",
                      backgroundColor: "rgba(0,0,255,0.2)",
                      tension: 0.3,
                    },
                  ],
                }}
              />
            </div>
          ))}
      </div>
    </div>
  );
}

export default App;















