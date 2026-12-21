export const procurementCategories = [
  {
    slug: "mild-steel", category: "mild-steel", label: "Mild steel",
    title: "Mild Steel Procurement in India | RitzYard",
    heading: "Source mild steel for construction and fabrication",
    description: "Browse mild steel sections, plates, pipes and TMT bars for projects in India. Specify grade, dimensions and tonnage when requesting a quote.",
    details: ["Include the section profile, thickness, length, and grade from your drawing or bill of quantities.", "For reinforcement bars, list the diameter and quantity by grade and ask whether a mill test certificate is available.", "Specify metric tonnes or pieces, plus site access and unloading constraints."],
  },
  {
    slug: "stainless-steel", category: "stainless-steel", label: "Stainless steel",
    title: "Stainless Steel Procurement in India | RitzYard",
    heading: "Source stainless steel for industrial projects",
    description: "Explore stainless steel sheets, tubes, pipes and fittings. Request project quotes with the grade, finish, dimensions and required quantity.",
    details: ["State the grade specified for the application, such as 304 or 316, and the required surface finish.", "List sheet thickness and cut sizes, or tube diameter, wall thickness and length.", "Ask the supplier to confirm material traceability, tolerances, and protective packaging if needed."],
  },
  {
    slug: "construction-materials", category: "construction", label: "Construction materials",
    title: "Bulk Construction Materials for Projects in India | RitzYard",
    heading: "Source bulk construction materials for your project",
    description: "Browse cement, blocks, aggregates, plywood and other building materials. Share project quantities and delivery requirements for a quote.",
    details: ["List the material and specification for each item, such as cement type, block size, or aggregate size.", "Use an unambiguous quantity and unit: bags, pieces, cubic meters, or metric tonnes.", "Give the delivery PIN code, requested date, site constraints, and whether the order can be delivered in batches."],
  },
  {
    slug: "electrical-materials", category: "electrical", label: "Electrical materials",
    title: "Electrical Materials Procurement in India | RitzYard",
    heading: "Source electrical materials for project installations",
    description: "Find cables, conduits, breakers and distribution boards in the RitzYard catalog. Share your electrical schedule and delivery requirements for a quote.",
    details: ["For cables, specify the conductor material, cross-section, number of cores, and voltage rating.", "For breakers or panels, include ratings, pole count, and enclosure requirements from your electrical schedule.", "List quantities per item and request confirmation of applicable standards and documentation before ordering."],
  },
] as const;

export const canonicalProductId = (id: string) => id === "10" ? "featured-1" : id;
