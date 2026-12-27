// Some NestJS add-ons are still CommonJS and require() the ESM core. Jest only allows that once
// the core is completely loaded, so it is loaded here before each test file.
import 'reflect-metadata';
import '@nestjs/common';
import '@nestjs/core';
