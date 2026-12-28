// Вырезка главного объекта через Apple Vision. Собирается командой cutout.mjs при первом запуске.
import CoreImage
import Foundation
import Vision

let args = CommandLine.arguments
guard args.count == 3, let image = CIImage(contentsOf: URL(fileURLWithPath: args[1])) else {
    print("Не удалось открыть картинку")
    exit(1)
}
let handler = VNImageRequestHandler(ciImage: image)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let result = request.results?.first else {
    print("Apple Vision не нашёл объект")
    exit(2)
}
let buffer = try result.generateMaskedImage(ofInstances: result.allInstances, from: handler, croppedToInstancesExtent: false)
try CIContext().writePNGRepresentation(
    of: CIImage(cvPixelBuffer: buffer),
    to: URL(fileURLWithPath: args[2]),
    format: .RGBA8,
    colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!
)
