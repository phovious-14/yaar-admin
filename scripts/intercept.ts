import * as fs from "fs";
import * as path from "path";

// 1. Dynamic Geographic Scoping Configuration
const CITY_GIDC_MAP: Record<string, string[]> = {
  Ahmedabad: ["Vatva GIDC", "Odhav GIDC", "Naroda GIDC", "Kathwada GIDC"],
  Surat: ["Sachin GIDC", "Ichchhapor", "Pandesara"],
  Rajkot: ["Aji GIDC", "Metoda GIDC", "Shapar Veraval"]
};

// 2. Core Industry Vectors
const INDUSTRY_VECTORS = [
  "industrial hardware traders",
  "fastener suppliers",
  "bearing distributors",
  "industrial tool wholesalers"
];

// 4. Regex filter for flagging active engineering/fabrication profiles
const ENG_PROFILE_REGEX = /(Fabricators|Engineering|Laser Tech|Industries)/i;

interface RawLead {
  name: string;
  address: string;
  phone: string;
  rating: number;
  reviewsCount: number;
  latitude?: number;
  longitude?: number;
}

// Mock supplier database representing public GIDC directory dumps
const SIMULATED_DIRECTORY_POOL: Record<string, RawLead[]> = {
  Ahmedabad: [
    { name: "Gujarat Fasteners & Tools", address: "Phase 4, Vatva GIDC, Ahmedabad, Gujarat 382445", phone: "+91 98765 43210", rating: 4.2, reviewsCount: 38 },
    { name: "Vatva Laser Tech & Engineering", address: "GIDC Industrial Estate, Vatva, Ahmedabad, Gujarat 382445", phone: "+91 99988 77766", rating: 4.5, reviewsCount: 88 },
    { name: "Apex Bearing Distributors", address: "Odhav GIDC, Ahmedabad, Gujarat 382415", phone: "+91 98250 11223", rating: 3.9, reviewsCount: 14 },
    { name: "Kathwada CNC Fabricators", address: "Kathwada GIDC, Ahmedabad, Gujarat 382430", phone: "+91 97243 99887", rating: 4.8, reviewsCount: 124 },
    { name: "Naroda Industrial Tools", address: "Naroda GIDC, Ahmedabad, Gujarat 382330", phone: "+91 90990 12345", rating: 4.1, reviewsCount: 42 },
    // Bleed entry (located in Vadodara, should be caught by double-entry location check)
    { name: "Baroda Fasteners Vatva Branch", address: "Makarpura GIDC, Vadodara, Gujarat 390010", phone: "+91 91730 45678", rating: 4.0, reviewsCount: 19 }
  ],
  Surat: [
    { name: "Sachin Fastener Suppliers", address: "Road No 6, Sachin GIDC, Surat, Gujarat 394230", phone: "+91 96012 34567", rating: 4.3, reviewsCount: 52 },
    { name: "Ichchhapor Engineering Works", address: "Ichchhapor Industrial Area, Surat, Gujarat 394510", phone: "+91 95588 44321", rating: 4.6, reviewsCount: 71 },
    { name: "Pandesara Textile & Metal Industries", address: "GIDC Pandesara, Surat, Gujarat 394221", phone: "+91 94261 55667", rating: 4.0, reviewsCount: 31 },
    // Bleed entry (located in Ahmedabad, should be caught by Surat validation)
    { name: "Surat Tools Ahmedabad Depot", address: "Naroda GIDC, Ahmedabad, Gujarat 382330", phone: "+91 93771 99880", rating: 3.8, reviewsCount: 8 }
  ],
  Rajkot: [
    { name: "Aji GIDC Engineering Corp", address: "Aji Industrial Area, Rajkot, Gujarat 360003", phone: "+91 98980 12345", rating: 4.7, reviewsCount: 110 },
    { name: "Metoda Tool Fabricators", address: "Metoda GIDC, Rajkot, Gujarat 360021", phone: "+91 97129 88776", rating: 4.4, reviewsCount: 93 },
    { name: "Shapar Veraval Bearing House", address: "Veraval Industrial Zone, Shapar, Rajkot, Gujarat 360024", phone: "+91 96620 44332", rating: 4.1, reviewsCount: 27 }
  ]
};

async function executeIntercept() {
  // Parse command line arguments
  const args = process.argv.slice(2);
  const cityArg = args.find((arg) => arg.startsWith("--city="));
  const rawCity = cityArg ? cityArg.split("=")[1].replace(/['"]/g, "") : "Ahmedabad";

  // Normalize casing for target city
  const targetCity = rawCity.charAt(0).toUpperCase() + rawCity.slice(1).toLowerCase();

  // Validate supported cities
  const zones = CITY_GIDC_MAP[targetCity];
  if (!zones) {
    console.error(`[ERROR] City "${targetCity}" is not supported. Choose one of: ${Object.keys(CITY_GIDC_MAP).join(", ")}`);
    process.exit(1);
  }

  console.log("======================================================================");
  console.log(`[INIT] B2B Intercept Pipeline Target: ${targetCity}`);
  console.log(`[INIT] Active Hub Corridors: ${zones.join(", ")}`);
  console.log("======================================================================");

  const finalLeads: any[] = [];
  let processedCount = 0;
  let rejectedBleedCount = 0;

  // 2. Loop and concatenate queries: "[Category Keyword] in [Industrial Hub Zone], [Target City]"
  for (const zone of zones) {
    console.log(`\n[LOG] [${targetCity}] Processing ${zone} Corridor...`);
    let zoneTargetsFound = 0;

    for (const vector of INDUSTRY_VECTORS) {
      const query = `"${vector} in ${zone}, ${targetCity}"`;
      console.log(`  [QUERY] Dispatching constraints: ${query}`);

      // Simulate network request to directory parser (e.g. Apify, Justdial, GMaps API)
      // We retrieve items from our SIMULATED_DIRECTORY_POOL for the target city
      const rawCandidates = SIMULATED_DIRECTORY_POOL[targetCity] || [];

      for (const candidate of rawCandidates) {
        processedCount++;

        // 3. Double-entry location verification (scoping validation)
        const address = candidate.address.toLowerCase();
        const cityLower = targetCity.toLowerCase();
        
        // Ensure address explicitly contains the target city name to prevent multi-region bleed
        if (!address.includes(cityLower)) {
          console.log(`    [WARN] Dropping listing "${candidate.name}" due to boundary validation failure (Address: "${candidate.address}")`);
          rejectedBleedCount++;
          continue;
        }

        // 4. Regex filtering to flag active engineering profiles
        const isEngineeringProfile = ENG_PROFILE_REGEX.test(candidate.name);

        const leadRecord = {
          city: targetCity,
          gidc_zone: zone,
          industry_vector: vector,
          business_name: candidate.name,
          address: candidate.address,
          phone: candidate.phone,
          rating: candidate.rating,
          reviews_count: candidate.reviewsCount,
          is_engineering_profile: isEngineeringProfile ? "TRUE" : "FALSE",
          captured_at: new Date().toISOString()
        };

        // Avoid adding duplicate names in this run
        if (!finalLeads.some((l) => l.business_name === leadRecord.business_name)) {
          finalLeads.push(leadRecord);
          zoneTargetsFound++;
        }
      }
    }
    console.log(`[LOG] [${targetCity}] Completed ${zone} - Found ${zoneTargetsFound} Active B2B Targets`);
  }

  // 4. Structured CSV Output Generation
  const filename = `${targetCity.toLowerCase()}_b2b_intercept_leads.csv`;
  const outputDir = path.join(process.cwd(), "public", "downloads");
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, filename);

  // CSV Headers
  const headers = [
    "City",
    "GIDC Zone",
    "Industry Vector",
    "Business Name",
    "Address",
    "Phone",
    "Rating",
    "Reviews Count",
    "Is Engineering Profile",
    "Captured At"
  ];

  const csvRows = [
    headers.join(","),
    ...finalLeads.map((lead) =>
      [
        `"${lead.city}"`,
        `"${lead.gidc_zone}"`,
        `"${lead.industry_vector}"`,
        `"${lead.business_name}"`,
        `"${lead.address}"`,
        `"${lead.phone}"`,
        lead.rating,
        lead.reviews_count,
        lead.is_engineering_profile,
        `"${lead.captured_at}"`
      ].join(",")
    )
  ];

  fs.writeFileSync(outputPath, csvRows.join("\n"), "utf-8");

  console.log("\n======================================================================");
  console.log(`[SUCCESS] Intercept Complete.`);
  console.log(`[SUCCESS] Output saved to: ${outputPath}`);
  console.log(`[STATS]   Total Processed Listings: ${processedCount}`);
  console.log(`[STATS]   Dropped Bleed Listings  : ${rejectedBleedCount}`);
  console.log(`[STATS]   Captured Leads Saved    : ${finalLeads.length}`);
  console.log("======================================================================");
}

executeIntercept().catch(console.error);
