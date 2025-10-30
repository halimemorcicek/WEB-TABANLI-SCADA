// PlcChart.js
/*import React, { useEffect, useState } from "react";
import { Line } from "react-chartjs-2";
import axios from "axios";
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Tooltip,
  Legend
);

const PlcChart = () => {
  const [chartData, setChartData] = useState({
    labels: [],
    datasets: [],
  });

  useEffect(() => {
    axios
      .get("http://85.99.123.243:5001/api/plc/logs")
      .then((response) => {
        const logs = response.data;

        const grouped = {};
        logs.forEach((log) => {
          if (!grouped[log.tagAddress]) {
            grouped[log.tagAddress] = {
              label: log.tagAddress,
              data: [],
              borderColor: getRandomColor(),
              fill: false,
            };
          }
          grouped[log.tagAddress].data.push({
            x: new Date(log.timestamp).toLocaleTimeString(),
            y: log.value,
          });
        });

        setChartData({
          datasets: Object.values(grouped),
        });
      })
      .catch((error) => {
        console.error("Grafik verisi alınamadı:", error);
      });
  }, []);

  const getRandomColor = () => {
    const letters = "0123456789ABCDEF";
    let color = "#";
    for (let i = 0; i < 6; i++) {
      color += letters[Math.floor(Math.random() * 16)];
    }
    return color;
  };

  return (
    <div style={{ width: "100%", height: "400px" }}>
      <h3>PLC Log Verileri</h3>
      <Line data={chartData} />
    </div>
  );
};

export default PlcChart;


*/
