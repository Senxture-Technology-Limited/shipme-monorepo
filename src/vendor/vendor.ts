interface Vendor {
    quote(credential, data): Promise<Object>
}