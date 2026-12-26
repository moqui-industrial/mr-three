// The acceptance walks of mr-three (./moq accept mr-three), against mr-three with the demo data it depends on.
suite(["BoxTypeViewer"], {
    server: {components: ["mr-three"], specs: ["BoxView"], conf: "conf/MoquiDevConf.xml"}
})
