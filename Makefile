PLUGIN_ID := com.local.quote-message
VERSION := $(shell python3 -c 'import json; print(json.load(open("plugin.json"))["version"])')
BUNDLE := dist/$(PLUGIN_ID)-$(VERSION).tar.gz

.PHONY: dist
dist: $(BUNDLE)

$(BUNDLE): plugin.json webapp/main.js Makefile
	mkdir -p dist
	tar -czf $@ --transform='s,^,$(PLUGIN_ID)/,' plugin.json webapp/main.js
