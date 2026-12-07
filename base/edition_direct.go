//go:build !store

package main

// StoreEdition is false for the edition sold directly with a licence key
// (own Setup.exe installer, built-in updater).
const StoreEdition = false
