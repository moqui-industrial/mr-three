// The acceptance walks of mr-three (./moq accept mr-three), against mr-three with the demo data it depends on.
suite(["BoxTypeViewer", "TownPictures", "TownWalks", "VillageVisit"], {
    server: {components: ["mr-three"], specs: ["WalkPeople"], conf: "conf/MoquiDevConf.xml"}
})
