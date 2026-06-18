import { NextResponse } from "next/server";
import * as fs from "fs";
import * as path from "path";

// Scoping Configuration
const CITY_GIDC_MAP: Record<string, string[]> = {
  Ahmedabad: ["Vatva GIDC", "Odhav GIDC", "Naroda GIDC", "Kathwada GIDC"],
  Surat: ["Sachin GIDC", "Ichchhapor", "Pandesara"],
  Rajkot: ["Aji GIDC", "Metoda GIDC", "Shapar Veraval"]
};

// Core Industry Vectors
const INDUSTRY_VECTORS = [
  "industrial hardware traders",
  "fastener suppliers",
  "bearing distributors",
  "industrial tool wholesalers"
];

// Regex filter for flagging active engineering/fabrication profiles
const ENG_PROFILE_REGEX = /(Fabricators|Engineering|Laser Tech|Industries)/i;

interface RawLead {
  name: string;
  address: string;
  phone: string;
  rating: number;
  reviewsCount: number;
}

// Mock supplier database representing public GIDC directory dumps
const SIMULATED_DIRECTORY_POOL: Record<string, RawLead[]> = {
  Ahmedabad: [
    { name: "Gujarat Fasteners & Tools", address: "Phase 4, Vatva GIDC, Ahmedabad, Gujarat 382445", phone: "+91 98765 43210", rating: 4.2, reviewsCount: 38 },
    { name: "Vatva Laser Tech & Engineering", address: "GIDC Industrial Estate, Vatva, Ahmedabad, Gujarat 382445", phone: "+91 99988 77766", rating: 4.5, reviewsCount: 88 },
    { name: "Apex Bearing Distributors", address: "Odhav GIDC, Ahmedabad, Gujarat 382415", phone: "+91 98250 11223", rating: 3.9, reviewsCount: 14 },
    { name: "Kathwada CNC Fabricators", address: "Kathwada GIDC, Ahmedabad, Gujarat 382430", phone: "+91 97243 99887", rating: 4.8, reviewsCount: 124 },
    { name: "Naroda Industrial Tools", address: "Naroda GIDC, Ahmedabad, Gujarat 382330", phone: "+91 90990 12345", rating: 4.1, reviewsCount: 42 },
    { name: "Baroda Fasteners Vatva Branch", address: "Makarpura GIDC, Vadodara, Gujarat 390010", phone: "+91 91730 45678", rating: 4.0, reviewsCount: 19 }
  ],
  Surat: [
    { name: "Sachin Fastener Suppliers", address: "Road No 6, Sachin GIDC, Surat, Gujarat 394230", phone: "+91 96012 34567", rating: 4.3, reviewsCount: 52 },
    { name: "Ichchhapor Engineering Works", address: "Ichchhapor Industrial Area, Surat, Gujarat 394510", phone: "+91 95588 44321", rating: 4.6, reviewsCount: 71 },
    { name: "Pandesara Textile & Metal Industries", address: "GIDC Pandesara, Surat, Gujarat 394221", phone: "+91 94261 55667", rating: 4.0, reviewsCount: 31 },
    { name: "Surat Tools Ahmedabad Depot", address: "Naroda GIDC, Ahmedabad, Gujarat 382330", phone: "+91 93771 99880", rating: 3.8, reviewsCount: 8 }
  ],
  Rajkot: [
    { name: "Aji GIDC Engineering Corp", address: "Aji Industrial Area, Rajkot, Gujarat 360003", phone: "+91 98980 12345", rating: 4.7, reviewsCount: 110 },
    { name: "Metoda Tool Fabricators", address: "Metoda GIDC, Rajkot, Gujarat 360021", phone: "+91 97129 88776", rating: 4.4, reviewsCount: 93 },
    { name: "Shapar Veraval Bearing House", address: "Veraval Industrial Zone, Shapar, Rajkot, Gujarat 360024", phone: "+91 96620 44332", rating: 4.1, reviewsCount: 27 }
  ]
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawCity = body.city || "Ahmedabad";
    
    // Normalize casing
    const targetCity = rawCity.charAt(0).toUpperCase() + rawCity.slice(1).toLowerCase();
    
    const zones = CITY_GIDC_MAP[targetCity];
    if (!zones) {
      return NextResponse.json(
        { error: `City "${targetCity}" is not supported. Supported: Ahmedabad, Surat, Rajkot.` },
        { status: 400 }
      );
    }

    const logs: string[] = [];
    logs.push(`======================================================================`);
    logs.push(`[INIT] B2B Intercept Pipeline Target: ${targetCity}`);
    logs.push(`[INIT] Active Hub Corridors: ${zones.join(", ")}`);
    logs.push(`======================================================================`);

    const finalLeads: any[] = [];
    let processedCount = 0;
    let rejectedBleedCount = 0;

    for (const zone of zones) {
      logs.push(`\n[LOG] [${targetCity}] Processing ${zone} Corridor...`);
      let zoneTargetsFound = 0;

      for (const vector of INDUSTRY_VECTORS) {
        const query = `"${vector} in ${zone}, ${targetCity}"`;
        logs.push(`  [QUERY] Dispatching constraints: ${query}`);

        const rawCandidates = SIMULATED_DIRECTORY_POOL[targetCity] || [];

        for (const candidate of rawCandidates) {
          processedCount++;
          
          // Double-entry location verification
          const address = candidate.address.toLowerCase();
          const cityLower = targetCity.toLowerCase();
          
          if (!address.includes(cityLower)) {
            logs.push(`    [WARN] Dropping listing "${candidate.name}" due to boundary validation failure (Address: "${candidate.address}")`);
            rejectedBleedCount++;
            continue;
          }

          // Regex engineering profile flag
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

          if (!finalLeads.some((l) => l.business_name === leadRecord.business_name)) {
            finalLeads.push(leadRecord);
            zoneTargetsFound++;
          }
        }
      }
      logs.push(`[LOG] [${targetCity}] Completed ${zone} - Found ${zoneTargetsFound} Active B2B Targets`);
    }

    // CSV Output Write
    const filename = `${targetCity.toLowerCase()}_b2b_intercept_leads.csv`;
    const outputDir = path.join(process.cwd(), "public", "downloads");
    
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputPath = path.join(outputDir, filename);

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

    logs.push(`\n======================================================================`);
    logs.push(`[SUCCESS] Intercept Complete.`);
    logs.push(`[SUCCESS] Output saved to: ${outputPath}`);
    logs.push(`[STATS]   Total Processed Listings: ${processedCount}`);
    logs.push(`[STATS]   Dropped Bleed Listings  : ${rejectedBleedCount}`);
    logs.push(`[STATS]   Captured Leads Saved    : ${finalLeads.length}`);
    logs.push(`======================================================================`);

    return NextResponse.json({
      success: true,
      city: targetCity,
      leadsCount: finalLeads.length,
      downloadUrl: `/downloads/${filename}`,
      logs,
      leads: finalLeads
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
