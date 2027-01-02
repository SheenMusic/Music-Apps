---
title: How I Make My Animated Score Videos
date: 2026-12-27
description: How I use AI to turn a piano performance into an animated score video, from preparing the files to the final render.
---

# How I Make My Animated Score Videos

People often ask how I make my animated score videos, the ones where the sheet music scrolls along with the piano and every note lights up as I play it. Here is a simple walkthrough of how they come together.

In the early days, I spent a lot of time learning different image and video programs to get the picture I had in mind. But AI has come a long way since then, and I don’t use traditional editing software for these videos anymore. So this isn’t really a tutorial on animated scores. <u>It’s more a look at how I use AI to help me make videos.</u>

This post has been a long time coming. I’d been turning it over in my head for quite a while, but I kept putting it off, because working with AI hardly seemed like something that needed explaining. Then I noticed that telling people “AI made the effects” didn’t really answer their questions. How do the notes know when to light up? Why does the recording sound so clean?

If you’ve been wondering the same things, read on.

---

By now my process is fairly settled, and it comes down to two stages: **preparing the materials** and **putting them together**. I usually work with **five basic files**: a MusicXML file, a PDF, a MIDI file, an audio file made from that MIDI, and the original video of me playing.

That’s just the combination my own style of video needs. There’s no single right way for an animated score to look, or to be made. I’ll stick to what I actually do, and once you see how it works, you can add or leave out whatever you like.

## Part One: Preparing the Materials

### 1. The score: PDF and MusicXML

To get a score into a video, most people would probably start by taking a photo of the sheet music they have, or downloading a copy from the internet. That can work. I do it differently for two reasons: I want the picture to be as **sharp** as possible, and I want the score to **scroll continuously** with the music, a bit like subtitles. Ordinary sheet music, laid out page by page, can’t easily do that. <u>So for me, giving the score its own special layout is a step I can hardly skip.</u>

At the moment, I write out the score in Sibelius, a notation program, and lay the whole piece out as a single continuous system: one long horizontal strip, with no line or page breaks. Then I export two files:

- **PDF**: the sharp, clean score you actually see in the video.
- **MusicXML**: a common format for digital sheet music. It stores the pitch, position, and length of every note, so AI can read the score precisely and know where everything is.

As I write this, though, notation software isn’t strictly necessary anymore, and neither is video editing software. The latest AI models can turn an audio recording into a high-quality score, which can then be laid out as a PDF and exported as MusicXML.

I still use notation software simply because I know it well. It gives me more control over the details, without having to describe every one of them to AI in words. And if you create the score from a digital piano’s MIDI file instead of from audio, the result is more accurate still. That brings us to the next step.

### 2. Filming and recording: MIDI, audio, and hands

When I film, I always play a **digital piano** rather than an acoustic one, and it’s always connected to my Mac. For this process, the most important difference is that a digital piano can record everything I do as data: how hard I press each key, how long I hold it, when the pedal goes down, and when it comes back up.

So once the camera is in position and I press record, Logic Pro is also running on the computer, capturing my playing as MIDI. That’s also the secret behind the clean sound. <u>What you hear isn’t picked up by a microphone. It’s produced afterward, from that data.</u> When I’ve finished filming, I choose a piano sound in Logic Pro, run the MIDI through it, and export the audio. That gives me three more files: the MIDI, the audio, and the video of my hands.

## Part Two: Putting It All Together

### 3. Matching the notes: connecting the score to the performance

Next, AI needs to work out how all these files relate to each other, and check whether I played any wrong notes. I put all five files in **the same folder**.

On a Mac, right-click the folder, hold down the Option key, and copy its **pathname**. Then open your AI tool, paste in the path, and write something like this:

> Please analyze the MIDI, MusicXML, and PDF files in this folder, and find the position on the score of every note in the MIDI file.
>
> If there’s anything you can’t recognize or match, let me know.

As long as I haven’t missed a note, hit a wrong one, or added one that isn’t in the score, this doesn’t take long. If something doesn’t match, I’ll usually record another take or make a small change to the score, until the two agree completely.

### 4. The audio: don’t forget the mix

Even when every note matches, I’m not quite ready to render the video. In a music video, **sound quality** matters too much to overlook. Audio exported from MIDI has no background noise, but it’s usually not **loud** enough. Put it straight into a video and upload it, and it will sound quiet and dull.

Since that audio file is already one of the five in the folder, all I need to send is a short prompt:

> There’s a piano recording in this folder that was exported from MIDI. Analyze it, then do a simple mix. Preserve the dynamics of my original performance as much as possible, and just bring the overall level up to the maximum that video platforms will accept.

### 5. The visuals: a moving score and lights driven by MIDI

With all of that in place, AI can start making the video. My prompt looks something like this:

> Please combine the performance video, the mixed audio, and the high-resolution PDF score in this folder into an animated score video, using the note positions we matched earlier.
>
> The score should glide smoothly, like a camera following the music, with no sudden jumps. Let it ease into motion at the beginning and ease to a stop at the end. Keep the notes being played slightly to the left of center.
>
> Use the MIDI data to control the lights. How hard a key is pressed sets how bright the note gets, and the note’s length sets how long it stays that bright. The pedal decides when the light goes out. If I let go of a key while the pedal is still down, keep a faint glow until the pedal comes up, then let it go fully dark.
>
> Don’t render the final video yet. First give me a preview at a low resolution and a low frame rate. Once I’ve checked it and I’m happy with everything, export the final version at a high resolution and a high frame rate.

<u>Asking for a rough, low-quality preview first is something I really recommend.</u> Rendering in high quality takes a long time, and if you’ve never edited a video with AI before, it can feel a bit like rolling the dice: you may need several tries before you get a result you like. Quick previews actually get you there faster.

## Final Thoughts

To be honest, I find it hard to imagine making effects like these on my own without today’s AI tools. AI will certainly keep challenging the way we live and work. <u>But in the end, it’s a tool that people use to get more done.</u> Rather than worrying about the threat it might pose, I think we’re better off spending that time working out how to use it well. After all, without a person to write the prompts and decide what they want, a carefully made animated score video wouldn’t simply appear out of nowhere.

AI is now a big part of how I work, and I’ll be writing more about what else it can do for musicians today.

2027 is just around the corner. What do you think AI will look like by then?

Happy New Year, a little early!
