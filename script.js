// Replace with your API Gateway endpoint
const API_URL = "https://your-api-gateway-id.execute-api.region.amazonaws.com/prod/latestData";

// DOM Elements
const elements = {
  panelId: document.getElementById("panel_id"),
  voltage: document.getElementById("voltage"),
  current: document.getElementById("current"),
  power: document.getElementById("power"),
  energy: document.getElementById("energy_kwh"),
  temperature: document.getElementById("temperature"),
  timestamp: document.getElementById("timestamp"),
  statusIndicator: document.getElementById("status-indicator"),
  statusText: document.getElementById("status-text"),
  uptime: document.getElementById("uptime"),
  powerTrend: document.getElementById("power-trend"),
  efficiency: document.getElementById("efficiency"),
  efficiencyPercent: document.getElementById("efficiency-percent"),
  voltageProgress: document.getElementById("voltage-progress"),
  currentProgress: document.getElementById("current-progress"),
  tempIndicator: document.getElementById("temp-indicator"),
  peakPower: document.getElementById("peak-power"),
  avgPower: document.getElementById("avg-power"),
  minTemp: document.getElementById("min-temp"),
  maxTemp: document.getElementById("max-temp")
};

// Data storage
let historicalData = [];
let systemStartTime = Date.now();
let previousPower = 0;
let statistics = {
  peakPower: 0,
  totalPower: 0,
  dataPoints: 0,
  minTemp: Infinity,
  maxTemp: -Infinity
};

// Chart configuration
const ctx = document.getElementById("powerChart").getContext("2d");
const powerChart = new Chart(ctx, {
  type: "line",
  data: {
    labels: [],
    datasets: [{
      label: "Power (W)",
      data: [],
      borderColor: "#58a6ff",
      backgroundColor: "rgba(88,166,255,0.1)",
      fill: true,
      tension: 0.4,
      pointRadius: 3,
      pointHoverRadius: 6,
      borderWidth: 2
    }, {
      label: "Temperature (°C)",
      data: [],
      borderColor: "#ffa657",
      backgroundColor: "rgba(255,166,87,0.1)",
      fill: false,
      tension: 0.4,
      pointRadius: 2,
      borderWidth: 2,
      yAxisID: 'y1'
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#e6edf3',
          usePointStyle: true
        }
      },
      tooltip: {
        backgroundColor: 'rgba(33, 38, 45, 0.9)',
        titleColor: '#e6edf3',
        bodyColor: '#e6edf3',
        borderColor: '#30363d',
        borderWidth: 1
      }
    },
    scales: {
      x: {
        title: { 
          display: true, 
          text: "Time",
          color: '#8b949e'
        },
        ticks: { color: '#8b949e' },
        grid: { color: 'rgba(139, 148, 158, 0.1)' }
      },
      y: {
        title: { 
          display: true, 
          text: "Power (W)",
          color: '#8b949e'
        },
        ticks: { color: '#8b949e' },
        grid: { color: 'rgba(139, 148, 158, 0.1)' },
        position: 'left'
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        title: {
          display: true,
          text: 'Temperature (°C)',
          color: '#8b949e'
        },
        ticks: { color: '#8b949e' },
        grid: {
          drawOnChartArea: false,
        },
      }
    },
    animation: {
      duration: 750,
      easing: 'easeInOutQuart'
    }
  }
});

// Utility functions
function animateValue(element, start, end, duration = 1000) {
  const startTime = performance.now();
  const range = end - start;
  
  function animate(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    const current = start + (range * progress);
    element.textContent = Math.round(current * 100) / 100;
    
    if (progress < 1) {
      requestAnimationFrame(animate);
    }
  }
  
  requestAnimationFrame(animate);
}

function updateUptime() {
  const now = Date.now();
  const uptime = now - systemStartTime;
  const hours = Math.floor(uptime / (1000 * 60 * 60));
  const minutes = Math.floor((uptime % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((uptime % (1000 * 60)) / 1000);
  
  elements.uptime.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function updateSystemStatus(status) {
  const pulse = elements.statusIndicator.querySelector('.pulse');
  
  pulse.className = 'pulse';
  elements.statusText.textContent = status;
  
  if (status.toLowerCase().includes('error') || status.toLowerCase().includes('offline')) {
    pulse.classList.add('error');
  } else if (status.toLowerCase().includes('warning') || status.toLowerCase().includes('maintenance')) {
    pulse.classList.add('warning');
  }
}

function updateProgressBars(voltage, current) {
  // Assuming max voltage is 50V and max current is 10A
  const voltagePercent = Math.min((voltage / 50) * 100, 100);
  const currentPercent = Math.min((current / 10) * 100, 100);
  
  elements.voltageProgress.style.width = `${voltagePercent}%`;
  elements.currentProgress.style.width = `${currentPercent}%`;
}

function updateTemperatureIndicator(temperature) {
  const tempIndicator = elements.tempIndicator;
  tempIndicator.className = 'temp-indicator';
  
  if (temperature > 70) {
    tempIndicator.classList.add('hot');
  } else if (temperature > 50) {
    tempIndicator.classList.add('warm');
  } else {
    tempIndicator.classList.add('cool');
  }
}

function updatePowerTrend(currentPower) {
  if (previousPower > 0) {
    const change = currentPower - previousPower;
    const percentChange = (change / previousPower) * 100;
    
    if (Math.abs(percentChange) < 1) {
      elements.powerTrend.textContent = '→ Stable';
      elements.powerTrend.className = 'trend';
    } else if (percentChange > 0) {
      elements.powerTrend.textContent = `↗ +${percentChange.toFixed(1)}%`;
      elements.powerTrend.className = 'trend up';
    } else {
      elements.powerTrend.textContent = `↘ ${percentChange.toFixed(1)}%`;
      elements.powerTrend.className = 'trend down';
    }
  }
  previousPower = currentPower;
}

function updateStatistics(data) {
  statistics.dataPoints++;
  statistics.totalPower += data.power;
  statistics.peakPower = Math.max(statistics.peakPower, data.power);
  statistics.minTemp = Math.min(statistics.minTemp, data.temperature);
  statistics.maxTemp = Math.max(statistics.maxTemp, data.temperature);
  
  const avgPower = statistics.totalPower / statistics.dataPoints;
  
  elements.peakPower.textContent = `${statistics.peakPower.toFixed(1)} W`;
  elements.avgPower.textContent = `${avgPower.toFixed(1)} W`;
  elements.minTemp.textContent = `${statistics.minTemp.toFixed(1)} °C`;
  elements.maxTemp.textContent = `${statistics.maxTemp.toFixed(1)} °C`;
}

function calculateEfficiency(power, voltage, current) {
  // Simplified efficiency calculation
  const theoreticalMax = voltage * current;
  const efficiency = theoreticalMax > 0 ? (power / theoreticalMax) * 100 : 0;
  return Math.min(efficiency, 100);
}

// Mock data generator for demo purposes
function generateMockData() {
  const now = new Date();
  return {
    panel_id: "SP-001",
    voltage: 24 + Math.random() * 8, // 24-32V
    current: 2 + Math.random() * 4,  // 2-6A
    power: 48 + Math.random() * 144, // 48-192W
    energy_kwh: 15.5 + Math.random() * 5, // 15.5-20.5 kWh
    temperature: 25 + Math.random() * 30, // 25-55°C
    status: "Online",
    timestamp: now.toISOString()
  };
}

async function fetchData() {
  try {
    // For demo purposes, use mock data. Replace with actual API call
    let data;
    try {
      const res = await fetch(API_URL);
      data = await res.json();
    } catch {
      // Fallback to mock data if API is not available
      data = generateMockData();
    }

    // Update basic metrics with animation
    elements.panelId.textContent = data.panel_id;
    
    const currentVoltage = parseFloat(elements.voltage.textContent) || 0;
    const currentCurrentVal = parseFloat(elements.current.textContent) || 0;
    const currentPowerVal = parseFloat(elements.power.textContent) || 0;
    
    animateValue({
      set textContent(val) {
        elements.voltage.textContent = `${val.toFixed(1)} V`;
      }
    }, currentVoltage, data.voltage);
    
    animateValue({
      set textContent(val) {
        elements.current.textContent = `${val.toFixed(1)} A`;
      }
    }, currentCurrentVal, data.current);
    
    animateValue({
      set textContent(val) {
        elements.power.textContent = `${val.toFixed(0)} W`;
      }
    }, currentPowerVal, data.power);
    
    elements.energy.textContent = `${data.energy_kwh.toFixed(2)} kWh`;
    elements.temperature.textContent = `${data.temperature.toFixed(1)} °C`;
    elements.timestamp.textContent = new Date(data.timestamp).toLocaleString();
    
    // Calculate and display efficiency
    const efficiency = calculateEfficiency(data.power, data.voltage, data.current);
    elements.efficiencyPercent.textContent = `${efficiency.toFixed(1)} %`;
    elements.efficiency.textContent = `Efficiency: ${efficiency.toFixed(1)}%`;
    
    // Update system status
    updateSystemStatus(data.status);
    
    // Update progress bars
    updateProgressBars(data.voltage, data.current);
    
    // Update temperature indicator
    updateTemperatureIndicator(data.temperature);
    
    // Update power trend
    updatePowerTrend(data.power);
    
    // Update statistics
    updateStatistics(data);
    
    // Store historical data
    historicalData.push({
      ...data,
      timestamp: new Date(data.timestamp)
    });
    
    // Keep only last 100 data points
    if (historicalData.length > 100) {
      historicalData.shift();
    }
    
    // Update chart
    const timeLabel = new Date(data.timestamp).toLocaleTimeString();
    powerChart.data.labels.push(timeLabel);
    powerChart.data.datasets[0].data.push(data.power);
    powerChart.data.datasets[1].data.push(data.temperature);

    if (powerChart.data.labels.length > 20) {
      powerChart.data.labels.shift();
      powerChart.data.datasets[0].data.shift();
      powerChart.data.datasets[1].data.shift();
    }
    
    powerChart.update('none'); // Disable animation for real-time updates

  } catch (err) {
    console.error("Error fetching data:", err);
    updateSystemStatus("Connection Error");
  }
}

// Chart period control
document.querySelectorAll('.chart-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.chart-btn').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    
    const period = this.dataset.period;
    // Here you would implement different time period logic
    console.log(`Switching to ${period} view`);
  });
});

// Update uptime every second
setInterval(updateUptime, 1000);

// Refresh data every 5 seconds
setInterval(fetchData, 5000);

// Initial load
fetchData();
updateUptime();
