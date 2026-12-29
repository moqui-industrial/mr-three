// The acceptance walks of mr-three (./moq accept mr-three), against mr-three with the demo data it depends on, two components with a mod, and the site of WalkPeople
// for the counters of the rooms.
suite(
    [
        "BoxPictures",
        "BoxTypeViewer",
        "CastAsk",
        "CounterPages",
        "FramedCall",
        "ModsVisit",
        "NewHire",
        "PackingPlan",
        "PagePictures",
        "ProductSizeViewer",
        "RoomPictures",
        "RoomWalks",
        "SlingWalk",
        "StreetWalk",
        "TownBuilt",
        "TownLooks",
        "TownPeople",
        "TownPictures",
        "TownWalks",
        "TwoPeople",
        "TwoVoices",
        "Venue",
        "VenuePictures",
        "VillageVisit",
        "Visitor",
        "WarehouseRacks"
    ],
    {
        server: {
            // the last two have a mod each, which ModsVisit turns on and off again
            components: ["mr-three", "example", "mr-marble"],
            specs: ["WalkPeople"],
            conf: "conf/MoquiDevConf.xml",
            // the call's media on a free port, beside a server that has the usual one
            properties: {
                moqui_conf__three__pass_site: "ZIZI_SHOP",
                moqui_conf__media_server__port: "0",
                // the village is here, for who has its counters open in the village (Visitor)
                moqui_conf__pass__frame_origins: "http://127.0.0.1:*"
            }
        }
    }
)
