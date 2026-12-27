---
title: "The traininglogs Journey"
side: "tech"
type: "Knowledge Base"
order: 1
description: "An application to track my workouts and use that data to train effectively."
date: "2026-12-26"
sourceUrl: "https://github.com/apoorvasharma007/traininglogs"
tags: ["tech", "fitness"]
---

In the not so distant future, I hope AI will get so good that a fitness product or service can capture our training in the gym. Until machines can do it, I have to tell them what I'm doing, and the machines try to make sense of that data.

## Why Should I Track My Workouts?

They say you can only improve what you can measure. Whether you are new to the gym or a long term disciple, you always have goals in your mind, and to achieve them you choose to train like a beast. Then there comes a time when you reach a plateau, and at that point the first thing out the window is the training plan. I have made this mistake several times in my lifting experience.

I can confidently tell you that you can make unimaginable progress, but only over years. We're talking 2, 3, 4, 5 years of consistent effort to get so good at something that it changes you as a person.

Not tracking your workouts keeps your progress in the blind spot. Changes in the mirror take years, but tracking your lifts will show you your week to week progress, and looking at that, to me at least, is very motivating.

Your gains come in 1 to 10 percent increments per week (considering typical strength and resistance training), and you can't do that mental math in your head every week. You have to write shit down.

Once you come to writing it down, you have several choices:

- Use a fitness tracking app.
- Use pen and paper.
- Write it down in a notes app or a spreadsheet.
- Talk to your AI assistant. It's a surprisingly good option these days. The main limitation is that AI will give you fitness advice on top of just tracking your data, and I am currently against the idea of letting AI dictate how you train or learn new skills.

All of these have limitations. If you just write stuff down, you can't track progress easily. Apps like Hevy, Strong and many others are usually not fully free, and you are boxed into a UI with limited options.

As a developer I had the option to use AI to make my own app, and what I found blew my mind. It's damn cheap to create a personal tracking app. The only limitation is that it doesn't offer the community you get with commercial apps.

So I made an app for me, and I intend to make it open source and let anyone create their own using this project. I love customisation, and my personal taste is against standardised UI. I think we can have a much better time if my fitness dashboard is Star Wars like and yours is to your liking!

## Version 1: A Python Script

Version 1 was a Python script using regex to process my text notes. It worked for a few months, as long as I typed them exactly the way the code expected. I logged 121 sessions like that, from October 2025 to April 2026.

But as my workouts evolve, we try to learn new skills like calisthenics, sprinting and running, and you need more and more regex customised to how I write it.

## The Problem to Solve

- A data structure that is generic and can evolve over time.
- A flexible capturing system that doesn't get in the way of the workout itself.
- Reliably storing the data and using it to generate insights.

For the data structure, we can go very far by using open source references. You don't even need NoSQL. You can create generic classes that support many forms of training across sports. Here is [our data model on GitHub](https://github.com/apoorvasharma007/traininglogs/blob/main/src/traininglogs/models/models.py).

For flexible input, I tried using AI directly. Take all the text, audio and images (if the note was written in your gym diary) and let AI parse it and save it. But that, at least for now, is expensive, and it still needs a lot of extra features, like voice logging. I haven't been able to build that yet, but I have tried to use AI in the app to minimise the number of times you have to click on your phone to record your workout.

I'm working with the assumption that, as a serious lifter, I always follow a workout plan long term, at least a few months. So I am definitely going to repeat stuff. A user experience that lets me easily see my workout on my phone and shows me today's targets felt like the better option to me.

So now I pick a program, the app opens the next workout with last time's weights filled in, and I log each set as I do it. It works with no signal. It's a simple web app that can support all forms of strength and conditioning training, also mobility.

I let you add custom information at every level, and the app saves it.

## Where It Goes Next

- Present my data visually in ways that are insightful and also fun, like your favourite anime or movie character giving you milestones every week that make you want to train harder.
- One place for every kind of training, not only lifting weights.
- Use live heart rate data to determine effort quality while the lifts are being performed in the gym. I'm not sure how active heart rate data from a fitness tracker can help us draw better insights about our effort. This is a major milestone.

I don't want it to be a data collector. I want it to make training more fun to track and generate more personalised insights.
