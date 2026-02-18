const https = require("https");
const { URL } = require("url");

class DatacakeEVSSimulator {
  constructor() {
    this.deviceEndpoints = new Map([
      [
        "ca368bd4-3801-4ea8-b635-c2f0ae54c5b6",
        "https://api.datacake.co/integrations/api/56abc62d-0f28-4636-a02c-ade047c87e1f/",
      ],
      [
        "1550d3a3-2284-470d-aa98-2669e3215475",
        "https://api.datacake.co/integrations/api/3a82d053-7e95-4bc5-a10c-5cd3df4720b4/",
      ],
      [
        "1072a962-2764-4ca9-89b4-1b9e506e15f8",
        "https://api.datacake.co/integrations/api/e05183a6-9ae6-4b4b-bc23-9625393fa0ed/",
      ],
    ]);

    this.ghanaBounds = {
      minLat: 4.736,
      maxLat: 11.173,
      minLon: -3.246,
      maxLon: 1.199,
    };

    this.intervalId = null;
    this.isRunning = false;
  }

  getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  getRandomFloat(min, max, decimals = 5) {
    const num = Math.random() * (max - min) + min;
    return parseFloat(num.toFixed(decimals));
  }

  generateVehicleId() {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const firstPart = letters.charAt(
      Math.floor(Math.random() * letters.length),
    );
    const secondPart = letters.charAt(
      Math.floor(Math.random() * letters.length),
    );
    const numbers = this.getRandomInt(10, 99);
    const lastNumbers = this.getRandomInt(10, 99);
    return `${firstPart}${secondPart}-${numbers}-${lastNumbers}`;
  }

  generatePayload() {
    const deviceIds = Array.from(this.deviceEndpoints.keys());
    const selectedDeviceId =
      deviceIds[Math.floor(Math.random() * deviceIds.length)];

    return {
      device: selectedDeviceId,
      battery_temp: this.getRandomInt(20, 80),
      soc: this.getRandomInt(0, 100),
      latitude: this.getRandomFloat(
        this.ghanaBounds.minLat,
        this.ghanaBounds.maxLat,
      ),
      longitude: this.getRandomFloat(
        this.ghanaBounds.minLon,
        this.ghanaBounds.maxLon,
      ),
      fault_code: this.getRandomInt(0, 255),
      vehicle_id: this.generateVehicleId(),
    };
  }

  async makeHttpRequest(url, data) {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const postData = JSON.stringify(data);

      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || (urlObj.protocol === "https:" ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
          "User-Agent": "Datacake-EVS-Simulator/1.0",
        },
        timeout: 10000,
      };

      const req = https.request(options, (res) => {
        let responseData = "";

        res.on("data", (chunk) => {
          responseData += chunk;
        });

        res.on("end", () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: responseData,
          });
        });
      });

      req.on("error", (error) => {
        reject(error);
      });

      req.on("timeout", () => {
        req.destroy();
        reject(new Error("Request timeout"));
      });

      req.write(postData);
      req.end();
    });
  }

  async sendData() {
    try {
      const payload = this.generatePayload();
      const endpoint = this.deviceEndpoints.get(payload.device);

      if (!endpoint) {
        throw new Error(`No endpoint found for device: ${payload.device}`);
      }

      console.log(
        `[${new Date().toISOString()}] Sending data for device ${payload.device}:`,
        payload,
      );

      const response = await this.makeHttpRequest(endpoint, payload);

      if (response.statusCode >= 200 && response.statusCode < 300) {
        console.log(
          `[${new Date().toISOString()}] ✓ Success: ${response.statusCode} - ${response.body}`,
        );
      } else {
        console.error(
          `[${new Date().toISOString()}] ✗ HTTP Error: ${response.statusCode} - ${response.body}`,
        );
      }
    } catch (error) {
      console.error(
        `[${new Date().toISOString()}] ✗ Error sending data:`,
        error.message,
      );
    }
  }

  start(intervalMs = 5000) {
    if (this.isRunning) {
      console.log("Simulator is already running");
      return;
    }

    console.log(`Starting Datacake EVS Simulator (interval: ${intervalMs}ms)`);
    this.isRunning = true;

    this.sendData();

    this.intervalId = setInterval(() => {
      this.sendData();
    }, intervalMs);
  }

  stop() {
    if (!this.isRunning) {
      console.log("Simulator is not running");
      return;
    }

    console.log("Stopping Datacake EVS Simulator");
    this.isRunning = false;

    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      configuredDevices: Array.from(this.deviceEndpoints.keys()),
      interval: this.intervalId ? "5 seconds" : "not set",
    };
  }
}

const simulator = new DatacakeEVSSimulator();

process.on("SIGINT", () => {
  console.log("\nReceived SIGINT, shutting down gracefully...");
  simulator.stop();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\nReceived SIGTERM, shutting down gracefully...");
  simulator.stop();
  process.exit(0);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
  simulator.stop();
  process.exit(1);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

if (require.main === module) {
  console.log("Datacake EVS Simulator");
  console.log("========================");
  console.log("Status:", simulator.getStatus());
  console.log("Starting simulator...");
  simulator.start();
}

module.exports = DatacakeEVSSimulator;
