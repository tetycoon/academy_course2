# Antony Course Selling --- Human → Technology → Skill

## 3D Scroll-Driven Homepage Master Specification

**Project:** Antony Course Selling\
**Frontend:** React 19 + Vite + Three.js / React Three Fiber\
**Backend:** NestJS + Prisma --- unchanged\
**Theme:** Light premium EdTech\
**Core visual story:** Human → Technology → Skill\
**Primary interaction:** Scroll-driven cinematic 3D transformation\
**Hero centerpiece:** Human learner / cybernetic learner\
**Rejected hero direction:** Sphere, globe, orb, circular glass core,
generic laptop-only hero

------------------------------------------------------------------------

# 1. Executive Concept

The Antony Course Selling homepage should tell a visual story instead of
simply placing 3D objects around a normal landing page.

The central metaphor is:

> **A learner starts as a human. Learning introduces technology and
> knowledge. Skills progressively integrate into the learner. The
> learner finishes transformed --- not into a machine, but into a more
> capable human.**

The visual narrative is:

``` text
HUMAN
  ↓
DISCOVER
  ↓
LEARN
  ↓
PRACTICE
  ↓
BUILD
  ↓
ACHIEVE
  ↓
CERTIFICATE
  ↓
HUMAN + SKILL
```

The machine components represent:

-   knowledge
-   tools
-   technology
-   practice
-   technical skills
-   progress

They must never visually suggest that technology is replacing the human.

The intended message is:

> **Technology enhances human intelligence. Learning transforms
> potential into capability.**

------------------------------------------------------------------------

# 2. The Hero Visual

The hero uses a single cinematic human/cyber learner as the main visual
subject.

The initial frame is mostly human.

As the user scrolls, cybernetic elements progressively appear and
connect to the learner.

The final transformation should resemble the uploaded visual reference
in spirit:

-   sophisticated human portrait
-   elegant cybernetic structures
-   metallic mechanical detail
-   blue/cyan lighting
-   violet accents
-   high-end futuristic aesthetic
-   realistic skin/material contrast

However, the uploaded image should be treated as **visual inspiration,
not an exact person or exact model to reproduce**.

------------------------------------------------------------------------

# 3. Critical Visual Rule

Do NOT use:

``` text
❌ giant glass sphere
❌ globe
❌ orb
❌ crystal ball
❌ circular Learning Core
❌ generic floating ball
❌ random 3D object
❌ generic laptop as the only hero visual
```

The hero's visual identity comes from the **human → cybernetic
transformation**.

------------------------------------------------------------------------

# 4. Brand Theme

The existing light theme is authoritative.

Do not convert the website to dark mode.

## Core colors

``` text
Primary:
#2563EB

Primary Strong:
#1D4ED8

Secondary:
#7C3AED

Accent Cyan:
#06B6D4

Accent Pink:
#EC4899
```

## Surfaces

``` text
Canvas:
#FFFFFF

Subtle:
#F8FAFC

Muted:
#F5F7FB

Brand Tint:
#EEF2FF

Violet Tint:
#F5F3FF

Cyan Tint:
#ECFEFF

Pink Tint:
#FDF2F8
```

## Text

``` text
Strong:
#111827

Default:
#1E293B

Soft:
#475569

Muted:
#64748B
```

------------------------------------------------------------------------

# 5. Visual Style

The 3D character should feel:

-   premium
-   futuristic
-   intelligent
-   human
-   technical
-   elegant
-   cinematic
-   sophisticated

Avoid:

-   cartoon character styling
-   game-character aesthetics
-   excessive neon
-   horror/cyborg aesthetics
-   aggressive robot styling
-   dark sci-fi backgrounds
-   excessive gold
-   excessive particles
-   mechanical clutter

The character should look like a **future learner**, not a robot.

------------------------------------------------------------------------

# 6. Homepage Story

The homepage should be structured as a cinematic scroll journey.

``` text
01 — HERO
    HUMAN

        ↓

02 — DISCOVER
    TECHNOLOGY STARTS CONNECTING

        ↓

03 — LEARN
    KNOWLEDGE MODULES APPEAR

        ↓

04 — PRACTICE
    SKILLS BECOME ACTIVE

        ↓

05 — BUILD
    HUMAN + TECHNOLOGY INTEGRATION

        ↓

06 — ACHIEVE
    FULL SKILL TRANSFORMATION

        ↓

07 — CERTIFICATE
    TECHNOLOGY SEPARATES

        ↓

08 — FINAL CTA
    HUMAN + ACQUIRED SKILL
```

------------------------------------------------------------------------

# 7. HERO --- START FRAME

The hero must NOT start with the fully cybernetic face.

The user should discover the transformation through scrolling.

## Start state

``` text
Human:
90–95%

Technology:
5–10%

Course modules:
hidden

Mechanical detail:
minimal

Particles:
very low

Lighting:
soft cyan + white

Camera:
medium cinematic portrait
```

Only small technological details should be visible around:

-   one temple
-   ear
-   neck
-   shoulder

The face should remain overwhelmingly human.

------------------------------------------------------------------------

# 8. Hero Layout

Desktop:

``` text
LEFT 45%
RIGHT 55%
```

## Left

``` text
Eyebrow
Headline
Description
Trust indicators
Primary CTA
Secondary CTA
```

## Right

``` text
Human learner
small initial cybernetic detail
subtle particles
very soft data elements
```

The character must be large enough to become the visual focal point.

Do not make the character tiny.

------------------------------------------------------------------------

# 9. Hero Copy

Use the existing Antony messaging direction.

Recommended:

``` text
Learn without limits.
Build what's next.
```

Supporting copy:

``` text
Learn practical skills from expert instructors
and transform your potential into real-world capability.
```

Primary CTA:

``` text
Explore Courses
```

Secondary CTA may use an existing valid destination.

Do not invent routes that do not exist.

------------------------------------------------------------------------

# 10. Character Composition

The character should be a premium portrait.

Preferred framing:

``` text
head
shoulders
upper torso
```

The face should remain the main emotional anchor.

The camera should initially show enough of the character for the user to
understand the transformation.

Avoid an overly close crop during the first frame.

------------------------------------------------------------------------

# 11. Character Model Strategy

Do not attempt to create one giant complicated mesh containing every
mechanical transition.

Use a layered model strategy.

Recommended structure:

``` text
HumanModel
│
├── HeadTech
├── FaceTech
├── EarTech
├── NeckTech
├── ShoulderTech
├── ArmTech
├── CourseModules
├── SkillModules
└── AchievementModules
```

The human body remains stable.

Cybernetic layers are introduced progressively.

------------------------------------------------------------------------

# 12. Recommended Asset Strategy

Use optimized `.glb` assets.

Possible assets:

``` text
human-learner.glb

head-tech.glb
face-tech.glb
ear-tech.glb
neck-tech.glb
shoulder-tech.glb
arm-tech.glb

course-module.glb
skill-module.glb
achievement-module.glb
certificate.glb
```

Assets should be:

-   optimized
-   compressed
-   reusable
-   independently transformable

Prefer Draco/KTX2 where appropriate.

Do not load every asset on the initial page.

------------------------------------------------------------------------

# 13. Better Than Actual Skin Morphing

Do not attempt a complex biological skin morph unless it is genuinely
necessary.

Instead use layered transitions:

``` text
Human state
+
cybernetic layers
```

Animate:

``` text
opacity
position
rotation
scale
material intensity
light intensity
```

This is more reliable and easier to art-direct.

------------------------------------------------------------------------

# 14. STATE 1 --- HUMAN

This is the first visual state.

``` text
Human:
100%

Technology:
0–5%

Course modules:
hidden

Mechanical lights:
off / extremely subtle

Particles:
minimal

Camera:
medium portrait
```

The learner should look calm, confident and curious.

------------------------------------------------------------------------

# 15. STATE 2 --- 20% CYBERNETIC

First technology appears.

Add subtle mechanical structures around:

``` text
temple
ear
neck
one shoulder
```

The transformation should feel elegant.

Do not cover the face.

Visual ratio:

``` text
Human:
80%

Technology:
20%
```

------------------------------------------------------------------------

# 16. DISCOVER SCENE

Purpose:

> The learner begins discovering technology.

As the user scrolls:

``` text
mechanical part
      ↓
floats toward character
      ↓
rotates
      ↓
aligns
      ↓
locks into position
      ↓
small cyan light activates
```

The mechanical pieces should appear to have purpose.

------------------------------------------------------------------------

# 17. Mechanical Connection Animation

Each part should have a short sequence:

``` text
1. distant position
2. slight acceleration
3. controlled rotation
4. approach target
5. magnetic alignment
6. lock
7. light activation
```

Use smooth easing.

Recommended:

``` text
power2.out
power3.out
expo.out
```

Avoid bouncing.

------------------------------------------------------------------------

# 18. STATE 3 --- 30% CYBERNETIC / LEARN

More technology is now connected.

The character begins receiving learning modules.

Floating data elements appear around the character.

Examples:

``` text
React
Python
UI/UX
Data Science
AI
Cloud
```

Only use real course/category data when available.

Do not fabricate course names.

------------------------------------------------------------------------

# 19. Learning Modules

Learning modules should not look like random HTML labels.

They should feel like 3D knowledge/data objects.

Concept:

``` text
Course
   ↓
Data module
   ↓
travels toward learner
   ↓
connects
   ↓
small energy pulse
```

The learner is visually absorbing knowledge.

------------------------------------------------------------------------

# 20. Course Data

Use existing application data hooks.

Potential sources:

``` text
useFeaturedCourses()
useCourses()
useCategories()
```

Use:

-   real course titles
-   real categories
-   real course metadata where appropriate

Never create fake courses solely for the animation.

If there is insufficient data, reduce the number of modules.

Do not duplicate items.

------------------------------------------------------------------------

# 21. LEARN SCENE

At this stage:

``` text
Human:
70%

Technology:
30%

Course modules:
visible

Particles:
low/medium

Lighting:
cyan + blue

Camera:
slightly closer
```

The character remains recognizable.

------------------------------------------------------------------------

# 22. STATE 4 --- 50% CYBERNETIC / BUILD

The transformation becomes much more visible.

Technology expands across:

``` text
right side of head
ear
neck
shoulder
upper arm
```

The human side remains clearly visible.

Visual ratio:

``` text
Human:
50–60%

Technology:
40–50%
```

This should be the most visually impressive transition.

------------------------------------------------------------------------

# 23. BUILD SCENE

Introduce more advanced learning representations.

Examples:

``` text
code module
data module
UI module
cloud module
AI module
```

Conceptual structure:

``` text
                 CODE
                   ↓
            ┌──────────────┐
            │ skill module │
            └──────────────┘
                   ↓

        DATA → LEARNER ← UI/UX

                   ↓
                AI
```

The modules should connect into the learner's cybernetic structure.

------------------------------------------------------------------------

# 24. Skill Energy

Use a subtle internal energy system.

Brand colors:

``` text
Blue
Cyan
Violet
```

Energy should travel through the cybernetic connections.

Animation:

``` text
course module
     ↓
connection
     ↓
energy pulse
     ↓
cybernetic component
     ↓
learner
```

Keep energy restrained.

No giant neon beams.

------------------------------------------------------------------------

# 25. PRACTICE SCENE

This stage represents active skill development.

The learner is surrounded by functional knowledge objects.

Examples:

``` text
code
data
design
cloud
AI
```

Use subtle 3D UI panels.

Do not fill the entire viewport with floating cards.

The character remains the focal point.

------------------------------------------------------------------------

# 26. STATE 5 --- ACHIEVE

At the climax:

``` text
Human:
~50%

Technology:
~50%

Cybernetic detail:
high

Skill modules:
surrounding learner

Particles:
subtle

Lighting:
blue + cyan + violet

Camera:
close cinematic portrait
```

The visual should resemble the uploaded reference direction.

The mechanical structure can become highly detailed.

------------------------------------------------------------------------

# 27. Cybernetic Design Language

Use:

-   brushed metal
-   dark metallic micro-components
-   cyan emissive strips
-   blue accents
-   violet highlights
-   small controlled gold/metal details
-   layered mechanical structures
-   cables
-   plates
-   precision components

Do not make every surface shiny.

Use material contrast:

``` text
skin:
soft / organic

metal:
controlled reflective

glass:
subtle

emissive:
small highlights
```

------------------------------------------------------------------------

# 28. ACHIEVEMENT MODULE

At the climax, introduce:

``` text
SKILL
100%
```

or an equivalent real progress state.

Do not invent false completion data.

If real progress is unavailable on the public homepage, use a conceptual
non-numeric achievement visual instead of claiming a specific
percentage.

------------------------------------------------------------------------

# 29. Camera Strategy

The camera is a major part of the storytelling.

Do not only move the character.

Move the camera.

------------------------------------------------------------------------

# 30. Camera --- Start

``` text
medium portrait
```

The user sees:

``` text
head
shoulders
upper torso
```

The character occupies approximately:

``` text
40–50%
of the visual region
```

------------------------------------------------------------------------

# 31. Camera --- Discover

Slowly move closer.

``` text
camera:
slightly forward
slightly right
```

Reveal the mechanical details.

------------------------------------------------------------------------

# 32. Camera --- Learn

Continue forward.

The face becomes more prominent.

Course modules move around the character.

------------------------------------------------------------------------

# 33. Camera --- Build

Camera moves closer and slightly around the character.

Use a subtle orbital camera movement:

``` text
small horizontal arc
+
small vertical shift
```

Do not create a full 360° spin.

------------------------------------------------------------------------

# 34. Camera --- Achieve

Use a cinematic close portrait.

The cybernetic structure is now clearly visible.

The camera should emphasize:

-   eye
-   temple
-   ear
-   neck
-   mechanical detail

The uploaded reference's close portrait aesthetic is appropriate here.

------------------------------------------------------------------------

# 35. Certificate Transition

This is a critical narrative moment.

After the achievement climax:

``` text
technology
     ↓
separates
     ↓
moves outward
     ↓
human remains
     ↓
certificate appears
```

Meaning:

> **Technology helped create the skill. The achievement belongs to the
> human.**

------------------------------------------------------------------------

# 36. Certificate Animation

Certificate starts edge-on.

``` text
edge-on
   ↓
small rotation
   ↓
front surface appears
   ↓
blue/cyan light sweep
   ↓
certificate settles
```

Use real certificate functionality where the user interacts with it.

Possible CTA:

``` text
Verify Certificate
```

or:

``` text
Explore Courses
```

depending on context.

------------------------------------------------------------------------

# 37. FINAL FRAME

The final frame should return toward a mostly human learner.

Technology remains as a small elegant integrated detail.

Concept:

``` text
START:
Human

MIDDLE:
Human + Technology

END:
Human + Skill
```

The final message:

``` text
Build what's next.
```

CTA:

``` text
Explore Courses
```

------------------------------------------------------------------------

# 38. Final Transformation Meaning

The complete story:

``` text
Potential
   ↓
Learning
   ↓
Technology
   ↓
Practice
   ↓
Skill
   ↓
Achievement
   ↓
Human + Capability
```

The final state should not look like a robot.

It should look like:

> **A human who has become technologically capable.**

------------------------------------------------------------------------

# 39. Scroll Timeline

Recommended full-page scroll progression:

``` text
0.00
HERO / HUMAN

0.10
FIRST TECHNOLOGY

0.25
DISCOVER

0.40
LEARN

0.55
PRACTICE

0.70
BUILD

0.82
ACHIEVE

0.92
CERTIFICATE TRANSITION

1.00
FINAL CTA
```

These are conceptual timeline positions, not mandatory exact values.

------------------------------------------------------------------------

# 40. Start Frame

Exact conceptual state:

``` text
Human:
100%

Technology:
5%

Course modules:
hidden

Particles:
very low

Camera:
medium portrait

Lighting:
white + subtle cyan

Character position:
slightly right

Character scale:
~0.85

Mechanical pieces:
hidden or very faint
```

------------------------------------------------------------------------

# 41. End of Transformation Frame

``` text
Human:
~50%

Technology:
~50%

Cybernetic detail:
high

Course modules:
visible

Achievement:
visible

Particles:
subtle

Camera:
close portrait

Lighting:
blue + cyan + violet

Character scale:
~1.05
```

------------------------------------------------------------------------

# 42. Certificate End Frame

``` text
Human:
mostly visible

Technology:
moving outward

Certificate:
front-facing

Lighting:
soft blue/cyan

Camera:
pulling back

Background:
white with subtle aurora
```

------------------------------------------------------------------------

# 43. Final CTA Frame

Return to a clean marketing composition.

``` text
LEFT
headline
description
CTA

RIGHT
human learner
small technology detail
certificate/achievement accent
```

Message:

> **Build what's next.**

------------------------------------------------------------------------

# 44. Hero Background

Keep the background light.

Base:

``` text
#FFFFFF
```

Use very subtle radial glows:

``` text
blue
violet
cyan
```

The strongest glow should sit behind the character.

The left text region should remain mostly white.

------------------------------------------------------------------------

# 45. Lighting

Lighting must evolve with the transformation.

## Start

``` text
white
soft cyan
```

## Middle

``` text
blue
cyan
```

## Achievement

``` text
blue
cyan
violet
```

## Certificate

``` text
white
cyan
soft blue
```

Avoid making the environment dark.

------------------------------------------------------------------------

# 46. Particles

Particles should represent knowledge/energy.

Do not create a starfield.

Recommended:

``` text
High:
100–160

Medium:
40–70

Low:
0
```

Particles should be:

-   tiny
-   soft
-   low opacity
-   slow

------------------------------------------------------------------------

# 47. Data Connections

When a course/module connects to the learner:

``` text
module appears
 ↓
moves toward learner
 ↓
connection line appears
 ↓
energy travels
 ↓
component activates
```

Use thin lines.

Do not use thick neon cables.

------------------------------------------------------------------------

# 48. Connection Lines

Connection colors:

``` text
#2563EB
#06B6D4
#7C3AED
```

Opacity should remain restrained.

The lines should disappear after the connection is established or become
subtle structural traces.

------------------------------------------------------------------------

# 49. Mouse Interaction

Mouse interaction is allowed only on capable desktop devices.

Mouse affects:

-   camera
-   character
-   floating modules
-   lighting

Maximum:

``` text
camera:
±3°

character:
±5–8px

modules:
±8–12px
```

Do not make the character follow the cursor aggressively.

------------------------------------------------------------------------

# 50. Reduced Motion

If reduced motion is enabled:

Disable:

-   continuous floating
-   strong parallax
-   camera orbit
-   mechanical flying animations
-   particle movement
-   large rotations

Use simple:

``` text
fade
small translate
state transitions
```

------------------------------------------------------------------------

# 51. Mobile

Mobile should not attempt the complete desktop complexity.

Recommended mobile:

``` text
headline
description
CTA

3D character
↓
small cybernetic detail
↓
2–3 knowledge modules
```

Reduce:

``` text
mechanical pieces
particles
connections
camera movement
```

Keep the transformation understandable.

------------------------------------------------------------------------

# 52. Mobile Character Composition

Do not crop away the important transformation.

Use:

``` text
head
shoulders
upper torso
```

The face remains visible.

Avoid placing important mechanical components outside the viewport.

------------------------------------------------------------------------

# 53. Device Capability Tiers

Use the existing capability system.

## High

Enable:

-   full character
-   layered cybernetic components
-   course modules
-   connection effects
-   particles
-   scroll camera
-   mouse parallax

## Medium

Use:

-   simplified character
-   fewer mechanical layers
-   fewer modules
-   reduced particles
-   simpler lighting

## Low

Use:

-   static visual
-   CSS depth
-   minimal motion

Never force heavy WebGL.

------------------------------------------------------------------------

# 54. Static Fallback

The fallback should show the same story visually.

Recommended static composition:

``` text
human learner
+
small cybernetic detail
+
soft blue/cyan/violet lighting
+
one or two learning modules
```

Do NOT fall back to:

``` text
sphere
orb
generic illustration
```

------------------------------------------------------------------------

# 55. Asset Loading

Do not load all transformation assets at page startup.

Use lazy loading.

Recommended sequence:

``` text
Human model
 ↓
initial cybernetic pieces
 ↓
remaining pieces as needed
 ↓
achievement assets
 ↓
certificate
```

Use optimized `.glb`.

------------------------------------------------------------------------

# 56. Performance

Three.js must remain outside the critical initial bundle.

Use:

``` text
React.lazy()
Scene3D
device capability detection
```

Target:

``` text
High desktop:
60 FPS

Medium:
45–60 FPS

Low:
static fallback
```

Remove expensive effects before sacrificing usability.

------------------------------------------------------------------------

# 57. WebGL Error Handling

If WebGL fails:

``` text
WebGL
 ↓
ErrorBoundary
 ↓
StaticVisual
 ↓
homepage continues
```

Never let the 3D scene break the homepage.

------------------------------------------------------------------------

# 58. Architecture

Use the existing per-section scene architecture.

Recommended:

``` text
components/three/

HumanLearner.tsx
CyberneticLayer.tsx
LearningModule3D.tsx
SkillConnection.tsx
AchievementModule.tsx
CertificateReveal.tsx
ParticleField.tsx
SceneLighting.tsx
```

Scene:

``` text
scenes/
HeroScene.tsx
```

Do not build a new persistent full-page Canvas architecture.

------------------------------------------------------------------------

# 59. HeroScene Responsibilities

`HeroScene` coordinates:

``` text
HumanLearner
CyberneticLayer
LearningModule3D
SkillConnection
AchievementModule
ParticleField
SceneLighting
camera
scroll progress
mouse parallax
device tier
reduced motion
```

It must not contain business logic.

------------------------------------------------------------------------

# 60. Animation Architecture

Use one normalized scroll progress:

``` text
0 → 1
```

Map it to:

``` text
human state
cybernetic opacity
component positions
component rotations
module visibility
camera position
camera target
lighting intensity
particles
certificate
```

Avoid many independent scroll listeners.

------------------------------------------------------------------------

# 61. Animation Principles

The animation should feel:

-   magnetic
-   smooth
-   intelligent
-   deliberate
-   cinematic

Avoid:

-   bouncing
-   shaking
-   excessive spinning
-   sudden teleportation
-   linear robotic movement

------------------------------------------------------------------------

# 62. Mechanical Part Motion

For each component:

``` text
hidden position
     ↓
approach
     ↓
rotation alignment
     ↓
snap/lock
     ↓
energy pulse
     ↓
resting state
```

The final lock should be subtle.

------------------------------------------------------------------------

# 63. Skin / Metal Contrast

The contrast between human and machine is essential.

Human:

``` text
soft
organic
warm
natural
```

Machine:

``` text
precise
structured
cool
metallic
technical
```

The combination creates the visual metaphor.

------------------------------------------------------------------------

# 64. Avoid Mechanical Overload

Even at the climax, do not cover the entire face.

Keep recognizable human anatomy.

The machine should wrap around the human.

It should not replace the face.

------------------------------------------------------------------------

# 65. Human Expression

The learner should have a confident, intelligent, calm expression.

Avoid:

-   aggressive expression
-   fear
-   pain
-   horror
-   robotic emotion

The transformation represents empowerment.

------------------------------------------------------------------------

# 66. Course UI Modules

Possible floating module:

``` text
FULL STACK DEVELOPMENT

12 / 18 Lessons

72% Progress

Continue Learning
```

Another:

``` text
PYTHON

Beginner → Advanced
```

Another:

``` text
CERTIFICATE

Verified
```

Only use values from real application data when they are factual.

Otherwise use non-numeric labels.

------------------------------------------------------------------------

# 67. Learning Module Animation

Example:

``` text
Python module
     ↓
appears
     ↓
floats
     ↓
moves toward learner
     ↓
connects to cybernetic layer
     ↓
cyan pulse
     ↓
module becomes part of system
```

This should be one of the signature animations of the site.

------------------------------------------------------------------------

# 68. Build Scene Composition

At approximately 50--70% scroll:

``` text
               CODE
                ↓

        ┌──────────────┐
        │ skill module │
        └──────────────┘
                ↓

DATA ─────── LEARNER ─────── UI/UX

                ↑
               AI
```

The connections should be elegant and sparse.

------------------------------------------------------------------------

# 69. Achievement Scene

The achievement state should feel like the climax.

Use:

-   stronger rim light
-   more visible cybernetic structure
-   subtle energy pulses
-   controlled particles
-   achievement badge

But keep the background light.

------------------------------------------------------------------------

# 70. Certificate Scene

The certificate is not simply a product card.

It is the emotional conclusion.

The machine elements should leave the learner.

The certificate becomes the proof of what was learned.

Narrative:

``` text
Technology
   ↓
Learning
   ↓
Skill
   ↓
Certificate
```

------------------------------------------------------------------------

# 71. Final Human State

The final character should look:

-   human
-   confident
-   capable
-   slightly enhanced
-   calm

The machine should not dominate anymore.

The message is:

> **The technology was the tool. The human gained the skill.**

------------------------------------------------------------------------

# 72. Homepage Sections After Hero

Do not implement all sections in one pass.

Recommended order:

``` text
Phase 1
Human Transformation Hero

Phase 2
Learning / Course Modules

Phase 3
Practice / Course Universe

Phase 4
Build / Featured Course

Phase 5
Achievement

Phase 6
Certificate

Phase 7
Final CTA
```

Each phase must be visually reviewed before the next.

------------------------------------------------------------------------

# 73. Existing Homepage Content

Preserve useful existing sections:

``` text
TrustStats
CategoriesSection
CourseGridSection
LearningJourney
TrainersSection
Testimonials
FaqSection
CtaBanner
```

Gradually enhance them rather than deleting content.

The 3D narrative should sit above and around the existing information
architecture.

------------------------------------------------------------------------

# 74. Conversion Protection

3D must never obscure:

-   headline
-   CTA
-   course discovery
-   course information
-   trust
-   navigation

The first viewport must immediately answer:

``` text
What is Antony?
What can I learn?
Why should I trust it?
Where do I explore courses?
```

------------------------------------------------------------------------

# 75. Backend Protection

Do not modify:

``` text
apps/api
prisma
payments
auth
notifications
uploads
enrollments
certificates backend
```

The redesign is frontend-only.

------------------------------------------------------------------------

# 76. Routing Protection

Do not change routes unless required for an existing valid anchor.

Preserve:

``` text
/
 /courses
 /courses/:slug
 /enroll/:slug
 /payment/*
 /certificates/verify/*
 /login
 /portal/*
 /admin/*
```

------------------------------------------------------------------------

# 77. Accessibility

Important text remains HTML.

3D is enhancement only.

Ensure:

-   semantic headings
-   keyboard navigation
-   accessible buttons
-   focus states
-   alt text
-   reduced motion
-   contrast
-   no critical information hidden inside WebGL

------------------------------------------------------------------------

# 78. SEO

Hero copy must remain real HTML.

Do not render important SEO content only inside Three.js.

------------------------------------------------------------------------

# 79. Visual Quality Requirements

The hero is successful only if:

``` text
[ ] Human is immediately recognizable.
[ ] Transformation is understandable without explanation.
[ ] Technology looks integrated, not pasted on.
[ ] Machine components never look destructive.
[ ] Human remains visible throughout.
[ ] Course/knowledge modules have meaning.
[ ] Scroll changes the visual state.
[ ] Camera movement contributes to the story.
[ ] Blue/cyan/violet lighting matches Antony.
[ ] Background remains light.
[ ] Character looks premium.
[ ] Mechanical detail is sophisticated.
[ ] No sphere exists.
[ ] No orb exists.
[ ] No globe exists.
[ ] No generic 3D hero object exists.
[ ] Mobile remains understandable.
[ ] Reduced motion works.
[ ] Static fallback works.
[ ] WebGL failure is safe.
[ ] Typecheck passes.
[ ] Lint passes.
[ ] Production build passes.
```

------------------------------------------------------------------------

# 80. Five Visual States Must Be Approved

Before building the complete scroll animation, create and review these
visual states:

## State 1

**Human Learner --- Clean**

``` text
Human 100%
Technology 0–5%
```

## State 2

**Human + 20% Cybernetic**

``` text
Human 80%
Technology 20%
```

## State 3

**Human + 50% Cybernetic**

``` text
Human 50–60%
Technology 40–50%
```

## State 4

**Full Cybernetic Learner**

``` text
Human recognizable
Technology highly detailed
```

## State 5

**Human + Certificate**

``` text
Technology separates
Human remains
Certificate becomes dominant
```

These five states are the art-direction checkpoints.

------------------------------------------------------------------------

# 81. Do Not Implement Blindly

Before building the complete scroll system:

1.  Create State 1.
2.  Review.
3.  Create State 2.
4.  Review.
5.  Create State 3.
6.  Review.
7.  Create State 4.
8.  Review.
9.  Create State 5.
10. Review.
11. Only then connect them with scroll animation.

This prevents wasting implementation time on the wrong visual concept.

------------------------------------------------------------------------

# 82. Start With Assets

The immediate next task is NOT the entire homepage.

First create/source the visual assets required for:

``` text
Human Learner
Cybernetic Face
Cybernetic Head
Cybernetic Ear
Cybernetic Neck
Cybernetic Shoulder
Learning Module
Achievement Module
Certificate
```

The assets must share:

-   same character
-   same camera orientation
-   compatible scale
-   compatible lighting
-   compatible materials

------------------------------------------------------------------------

# 83. Asset Consistency

All visual states must preserve:

``` text
same face
same hair
same skin
same proportions
same camera
same lighting direction
same pose
```

Only the cybernetic layers change.

This is essential for a convincing transformation.

------------------------------------------------------------------------

# 84. Camera Consistency

All states must be designed around one base camera.

Do not generate each state from completely different camera angles.

Use:

``` text
same focal length
same character scale reference
same head position
same eye line
```

Then animate the camera during scroll.

------------------------------------------------------------------------

# 85. Final Narrative

The complete experience should communicate:

``` text
YOU START WITH POTENTIAL
          ↓
YOU DISCOVER KNOWLEDGE
          ↓
YOU LEARN
          ↓
YOU PRACTICE
          ↓
YOU BUILD
          ↓
YOU DEVELOP SKILLS
          ↓
YOU ACHIEVE
          ↓
YOU EARN PROOF
          ↓
YOU BECOME MORE CAPABLE
```

The technology is the visual metaphor.

The human is always the hero.

------------------------------------------------------------------------

# 86. Final Design Principle

The website should never communicate:

> "Look at our cool 3D animation."

It should communicate:

> **"Watch your potential become skill."**

That is the purpose of the entire 3D scroll experience.

------------------------------------------------------------------------

# 87. Immediate Implementation Rule

For the first implementation session:

**ONLY build the five visual states and the Human Learner hero
foundation.**

Do NOT build:

-   complete Course Universe
-   all homepage scenes
-   full certificate system
-   admin 3D
-   portal 3D
-   backend changes
-   unrelated UI redesign

Stop after the visual states are ready for review.

Only after approval should the scroll choreography be implemented.

------------------------------------------------------------------------

# 88. Definition of Done

The first phase is complete when:

``` text
Human learner asset works
+
Cybernetic layers work
+
5 visual states are possible
+
real course data can feed modules
+
light-theme lighting works
+
desktop composition works
+
mobile fallback exists
+
reduced-motion exists
+
static fallback exists
+
typecheck passes
+
lint passes
+
production build passes
```

Then stop.

The next phase is the actual scroll choreography.

------------------------------------------------------------------------

# 89. Master Instruction

Treat this document as the single source of truth for the new Antony 3D
homepage direction.

The most important concept is:

``` text
HUMAN
   ↓
TECHNOLOGY
   ↓
KNOWLEDGE
   ↓
SKILL
```

Do not return to the rejected spherical Learning Core concept.

Do not substitute a generic laptop hero.

Do not create random 3D decoration.

Build a visual story where the learner is the hero and technology is the
representation of learning.

**Human → Technology → Skill.**
