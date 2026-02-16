const express = require('express')
const app = express()
const port = 3000

// getting-started.js
const mongoose = require('mongoose');
const Song = require("./models/song");
const ejsLayouts = require("express-ejs-layouts");
const engine = require("ejs-mate");
const methodOverride = require("method-override");

app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));   // 🔥🔥🔥 REQUIRED
const session = require("express-session");

/* 🔐 ADMIN LOGIN */
const ADMIN = {
    username: "admin",
    password: "admin123"
};

app.use(session({
    secret: "keyboardcat",
    resave: false,
    saveUninitialized: false
}));

/* ✅ ADD RIGHT HERE */
app.use((req, res, next) => {
    res.locals.session = req.session;
    next();
});
app.use((req,res,next)=>{
    const match = req.path.match(/language\/(\w+)/);
    res.locals.activeLang = match ? match[1] : null;
    next();
});



function requireAdmin(req, res, next) {

    if (!req.session.isAdmin) {
        return res.redirect("/admin/login");
    }

    next();
}



main().catch(err => console.log(err));

async function main() {
  await mongoose.connect('mongodb://127.0.0.1:27017/aahamanchipata');

  // use `await mongoose.connect('mongodb://user:password@127.0.0.1:27017/test');` if your database has auth enabled
}

app.set("view engine","ejs");
app.engine("ejs", engine);   
app.use(ejsLayouts);
app.set("layout", "layouts/boilerplate");


app.get('/', (req, res) => {
  res.redirect("/songs")
})

app.get("/admin/login", (req, res) => {
    res.render("adminlogin");
});
app.post("/admin/login", (req, res) => {

    const { username, password } = req.body;

    if (
        username === ADMIN.username &&
        password === ADMIN.password
    ) {
        req.session.isAdmin = true;

        return res.redirect("/songs");
    }

    res.send("Invalid admin credentials ");
});
app.get("/admin/logout", (req, res) => {

    req.session.destroy(() => {
        res.redirect("/admin/login");
    });

});



app.get('/songs', async (req, res) => {

    const songs = await Song.find({});

    const trending = await Song.find({})
        .sort({ views: -1 })
        .limit(10);

    res.render("home", { songs, trending });

});



app.get("/songs/addlyrics",requireAdmin, async(req,res)=>{
  res.render("addlyrics")
     
});


app.post('/songs/addlyrics',requireAdmin, async (req, res) => {

    try {

        const {
            songtitle,
            moviename,
            language,
            slug,
            singers,
            lyricist,
            musicdirector,
            composer,
            releasedyear,
            label,
            genre,
            musicstyle,
            imageurl,
            lyrics
        } = req.body;

        // ✅ Required fields check
        if (!songtitle || !language || !slug || !lyrics) {
            return res.send("Missing required fields 😌");
        }

        // ✅ Safe number handling
        const releasedYearNumber = releasedyear
            ? Number(releasedyear)
            : undefined;

        if (releasedyear && isNaN(releasedYearNumber)) {
            return res.send("Invalid Released Year 😌");
        }

        // ✅ Lyrics Map
        const lyricsMap = new Map();
        lyricsMap.set(language.toLowerCase(), lyrics.trim());

        // ✅ Create Song
        const newSong = new Song({

            songtitle: songtitle.trim(),
            moviename: moviename?.trim(),
            language,
            slug,

            singers: cleanArray(singers),
            lyricist: cleanArray(lyricist),
            musicdirector: cleanArray(musicdirector),
            composer: cleanArray(composer),

            releasedyear: releasedYearNumber,

            label: label?.trim(),
            genre: genre?.trim(),
            musicstyle: musicstyle?.trim(),

            lyrics: lyricsMap,

            image: {
                url: imageurl.trim(),
                alt: songtitle
            }

        });

        await newSong.save();

        console.log("✅ Song Saved:", newSong.songtitle);

        // ✅ Better redirect 🎯🔥
        res.redirect(`/songs/${newSong.slug}`);

    } catch (err) {

        console.log("❌ Error Saving Song:", err);

        if (err.code === 11000) {
            return res.send("Slug already exists 😌");
        }

        res.send("Error saving song 😌");

    }

});


app.get('/songs/:slug/edit',requireAdmin, async (req, res) => {

    const { slug } = req.params;

    const song = await Song.findOne({ slug });

    if (!song) return res.send("Song not found 😌");

    res.render("editlyrics", { song });

});
//
app.get('/songs/:slug', async (req, res) => {

    const song = await Song.findOne({ slug: req.params.slug });

    if (!song) return res.send("Song not found 😌");

    song.views = (song.views || 0) + 1;
    await song.save();

    const trending = await Song.find({})
        .sort({ views: -1 })
        .limit(8);

    res.render("show", { song, trending });   // 🔥 SEND TRENDING
});

app.get('/trending', async (req, res) => {
  try {
    // 🔥 Top 10 trending by views
    const trending = await Song.find({})
      .sort({ views: -1 })
      .limit(10);

    res.render("trending", { trending });

  } catch (err) {
    console.error(err);
    res.send("Error loading trending songs");
  }
});

app.put('/songs/:slug', async (req, res) => {

    try {

        const { slug } = req.params;

        const song = await Song.findOne({ slug });

        if (!song) return res.send("Song not found 😌");

        const {
            songtitle,
            moviename,
            language,
            singers,
            lyricist,
            musicdirector,
            composer,
            releasedyear,
            label,
            genre,
            musicstyle,
            imageurl,
            imagealt
        } = req.body;

        // ✅ Basic updates
        song.songtitle = songtitle;
        song.moviename = moviename;
        song.language = language;

        song.singers = singers?.split(',').map(s => s.trim()) || [];
        song.lyricist = lyricist?.split(',').map(s => s.trim()) || [];
        song.musicdirector = musicdirector?.split(',').map(s => s.trim()) || [];
        song.composer = composer?.split(',').map(s => s.trim()) || [];

        song.releasedyear = releasedyear ? Number(releasedyear) : undefined;

        song.label = label;
        song.genre = genre;
        song.musicstyle = musicstyle;

        // ✅ 🔥 PASTE YOUR LYRICS LOGIC HERE 🔥

        if (req.body.lyrics) {
            Object.entries(req.body.lyrics).forEach(([lang, text]) => {
                if (text && text.trim()) {
                    song.lyrics.set(lang.toLowerCase(), text.trim());
                }
            });
        }

        if (req.body.newLanguage && req.body.newLyrics?.trim()) {
            song.lyrics.set(
                req.body.newLanguage.toLowerCase(),
                req.body.newLyrics.trim()
            );
        }

        // ✅ Image update
        if (imageurl) {
            song.image = {
                url: imageurl,
                alt: imagealt?.trim() || songtitle
            };
        }

        await song.save();   // 🎯 AFTER lyrics update

        res.redirect(`/songs/${song.slug}`);

    } catch (err) {

        console.log(err);
        res.send("Update error 😌");

    }
});



app.get('/admin', async (req, res) => {

    try {

        // ✅ Fetch songs
        const songs = await Song.find({}).sort({ createdAt: -1 });

        // ✅ Trending songs (top views)
        const trending = await Song.find({})
            .sort({ views: -1 })
            .limit(8);

        res.render("admin", { songs, trending });

    } catch (err) {

        console.log(err);
        res.send("Admin panel error 😌");

    }

});

app.get('/songs/language/:lang', async (req, res) => {

    try {

        const { lang } = req.params;

        const songs = await Song.find({
            language: lang.toLowerCase()
        });

        const trending = await Song.find({})
            .sort({ views: -1 })
            .limit(10);

        res.render("home", { songs, trending });

    } catch (err) {

        console.log(err);
        res.send("Language filter error 😌");

    }

});

app.get('/trending', async (req, res) => {

    try {

        // 🔥 Top trending songs by views
        const trending = await Song.find({})
            .sort({ views: -1 })   // highest views first
            .limit(12);            // adjust as needed

        res.render("trending", { trending });

    } catch (err) {

        console.log(err);
        res.send("Trending page error 😌");

    }

});
app.get("/search", async (req, res) => {

    const q = req.query.q;

    if (!q) return res.redirect("/");

    let songs;

    try {

        // ✅ TEXT SEARCH (FAST + RANKED)
        songs = await Song.find(
            { $text: { $search: q } },
            { score: { $meta: "textScore" } }
        ).sort({ score: { $meta: "textScore" } });

        // ✅ FALLBACK (if no text results)
        if (songs.length === 0) {

            songs = await Song.find({
                $or: [
                    { songtitle: { $regex: q, $options: "i" } },
                    { moviename: { $regex: q, $options: "i" } },
                    { singers: { $regex: q, $options: "i" } },
                    { lyricist: { $regex: q, $options: "i" } },
                    { musicdirector: { $regex: q, $options: "i" } },
                    { composer: { $regex: q, $options: "i" } },
                    { genre: { $regex: q, $options: "i" } }
                ]
            }).sort({ views: -1 });   // ✅ Popular first
        }

    } catch (err) {

        console.error(err);

        songs = [];
    }

    // ✅ Trending songs (same logic as home)
    const trending = await Song.find()
        .sort({ views: -1 })
        .limit(5);

    res.render("search", {
        songs,
        q,
        trending
    });
});







app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
