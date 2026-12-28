# Decisions

Next ID: D6

## D4 The site has no dark theme

The page is cream while reading and dark blue in the game. The night is what tells the visitor that the page has become a game, so a dark theme for reading, or one that follows the system setting, would take that away.

## D5 The game does not use the ECS engine

`@pierre/ecs` is the owner's engine for games with many entities. Here there is one character, and his level is the HTML of the page: the browser lays it out, draws it and scrolls it. The engine's storage, renderer and camera would have nothing to do.
